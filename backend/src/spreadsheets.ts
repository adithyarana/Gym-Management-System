import ExcelJS from "exceljs";
import {parse} from "csv-parse/sync";
import yauzl from "yauzl";
import {Readable} from "node:stream";
import {feeValid,validDay} from "./validation.ts";

export const headers=["Name","Mobile","Plan","Fee","Joining Date","Next Due Date"];
export const maxRows=1000;
export class ImportError extends Error {}
const problem=(message:string)=>new ImportError(message);

async function checkWorkbook(buffer:Buffer){
  await new Promise<void>((resolve,reject)=>yauzl.fromBuffer(buffer,{lazyEntries:true},(error,zip)=>{
    if(error || !zip) return reject(problem("This file is not a readable Excel workbook."));
    let bytes=0;
    zip.on("error",reject);
    zip.on("end",resolve);
    zip.on("entry",entry=>{
      bytes+=entry.uncompressedSize;
      if(bytes>20*1024*1024 || zip.entryCount>500){
        zip.close();reject(problem("Workbook is too large. Split it into smaller files."));return;
      }
      zip.readEntry();
    });
    zip.readEntry();
  }));
}

type Line={row:number;cells:string[]};
export async function readSheet(format:unknown,encoded:unknown):Promise<Line[]>{
  if(typeof encoded!=="string" || encoded.length>2796204) throw problem("Choose a file up to 2 MB.");
  const buffer=Buffer.from(encoded,"base64");
  if(!buffer.length || buffer.length>2097152) throw problem("Choose a non-empty file up to 2 MB.");
  const lines:Line[]=[];
  if(format==="csv"){
    let records:string[][];
    try{records=parse(buffer,{bom:true,relax_column_count:true,skip_empty_lines:false,max_record_size:8192});}
    catch{throw problem("Invalid CSV. Use a comma-separated UTF-8 file.");}
    records.forEach((cells,i)=>{if(cells.some(v=>v.trim()))lines.push({row:i+1,cells});});
  }else if(format==="xlsx"){
    const book=new ExcelJS.Workbook();
    try{await checkWorkbook(buffer);await book.xlsx.read(Readable.from([buffer]));}
    catch(e){throw e instanceof ImportError?e:problem("Could not read the workbook. Save it as .xlsx and try again.");}
    const sheet=book.worksheets[0];
    if(!sheet) throw problem("Workbook has no worksheets.");
    sheet.eachRow(row=>{
      if(lines.length>maxRows) throw problem("Import up to 1,000 members at a time.");
      if(row.cellCount>64) throw problem("Use only the six template columns.");
      const cells=Array.from({length:row.cellCount},(_,i)=>{
        const v=row.getCell(i+1).value;
        if(v instanceof Date) return v.toISOString().slice(0,10);
        if(v!==null && typeof v==="object") return "\u0000";
        return String(v??"");
      });
      if(cells.some(v=>v.trim())) lines.push({row:row.number,cells});
    });
  }else throw problem("Choose an Excel (.xlsx) or CSV file.");
  const header=lines.shift()?.cells.map(s=>s.trim().toLowerCase())??[];
  while(header.at(-1)==="")header.pop();
  const indices=headers.map(h=>header.indexOf(h.toLowerCase()));
  if(indices.includes(-1)||header.length!==headers.length) throw problem("Use the six column names from the import template.");
  if(lines.length===0 || lines.length>maxRows) throw problem("Include between 1 and 1,000 member rows.");
  return lines.map(({row,cells})=>({row,cells:[...indices.map(i=>(cells[i]??"").trim()),...cells.slice(header.length).filter(Boolean)]}));
}

function dateCell(s:string){return s.replace(/^(\d{2})-(\d{2})-(\d{4})$/,"$3-$2-$1");}
export function reviewRows(lines:Line[],plans:{id:string;name:string}[],existing:Set<string>){
  const seen=new Set<string>();
  return lines.map(({row,cells})=>{
    const [name,rawMobile,plan,fee,start,end]=cells;
    const mobile=rawMobile.replace(/[\s()-]/g,"").replace(/^(\+91|91|0)(?=\d{10}$)/,"");
    const joined=dateCell(start), due=dateCell(end);
    const matches=plans.filter(p=>p.name.toLowerCase()===plan.toLowerCase());
    const match=matches.find(p=>p.name===plan)??(matches.length===1?matches[0]:undefined);
    const errors:string[]=[];
    if(cells.includes("\u0000")||cells.length!==6)errors.push("Use plain values in the six template columns.");
    if(!name || name.length>100)errors.push("Enter a name up to 100 characters.");
    if(!/^[6-9]\d{9}$/.test(mobile))errors.push("Invalid Indian mobile number.");
    if(existing.has(mobile))errors.push("Mobile already registered in this gym.");
    if(seen.has(mobile))errors.push("Repeated mobile in this file.");
    if(!match)errors.push("Use an existing plan name from this gym.");
    if(!feeValid(fee))errors.push("Enter a valid fee in rupees.");
    if(!validDay(joined)||!validDay(due)||due<joined)errors.push("Check joining and next due dates.");
    if(!errors.length)seen.add(mobile);
    return {row,name,mobile,plan,planId:match?.id,fee,joined,due,errors};
  });
}

export function sheet(book:ExcelJS.Workbook,name:string,labels:string[]){
  const ws=book.addWorksheet(name,{views:[{state:"frozen",ySplit:1}]});
  ws.addRow(labels);
  ws.columns.forEach((col,i)=>{col.width=Math.max(labels[i].length+5,20);});
  ws.getRow(1).eachCell(cell=>{
    cell.font={bold:true,color:{argb:"FFFFFFFF"}};
    cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FF12523F"}};
  });
  return ws;
}
