"use client";
import {useState} from "react";
import {Download,FileSpreadsheet,Upload} from "lucide-react";
import {submit} from "../../actions";

type Row={row:number;name:string;mobile:string;plan:string;fee:string;joined:string;due:string;errors:string[]};
type Preview={valid:number;version:string;rows:Row[]};

function encode(file:File):Promise<string>{
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result).split(",")[1]);
    reader.onerror=()=>reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

export default function TransferPanel({plans,month:initialMonth}:{plans:string[];month:string}){
  const [month,setMonth]=useState(initialMonth);
  const [file,setFile]=useState<File|null>(null);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [completed,setCompleted]=useState(false);
  async function processFile(confirm:boolean){
    if(!file||busy)return;
    setBusy(true);setError("");setNotice("");
    try{
      const format=file.name.split(".").pop()?.toLowerCase();
      if(file.size>2*1024*1024 || !["csv","xlsx"].includes(format??""))throw new Error("Choose an .xlsx or .csv file up to 2 MB.");
      const data={format,file:await encode(file),version:preview?.version};
      if(confirm){
        const result=await submit("/owner/import/confirm",data);
        setPreview(null);setCompleted(true);
        setNotice(`${result.imported} members imported. ${result.skipped} rows skipped.`);
      }else setPreview(await submit("/owner/import/preview",data));
    }catch(e){setError((e as Error).message);setPreview(null);}
    finally{setBusy(false)}
  }
  return <>
    <section className="dir-card">
      <h2><Upload size={20}/>Import members</h2>
      <p>Fill in the first sheet of the Excel template, or upload a CSV with the same six column names. Use one row per member.</p>
      <a className="download" href="/api/owner/import/template" download><Download size={16}/>Download Excel template</a>
      <p><strong>Your plans</strong> · {plans.length?plans.join(", "):<a href="/members">Create a membership plan first</a>}</p>
      <label>Member file<input type="file" accept=".xlsx,.csv" disabled={busy} onChange={e=>{
        setFile(e.target.files?.[0]??null);setPreview(null);setError("");setNotice("");setCompleted(false);
      }}/></label><small>Up to 1,000 members and 2 MB. Use YYYY-MM-DD or DD-MM-YYYY for dates.</small>
      <div className="controls"><button disabled={!file||busy||completed} onClick={()=>processFile(false)}>Preview import</button></div>
      {busy && <p role="status">Processing your file…</p>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice} <a href="/members">Open members</a></p>}
      {preview && <div>
        <h3>Review your file</h3>
        <p>{preview.rows.length} rows · {preview.valid} ready to import · {preview.rows.length-preview.valid} to skip</p>
        <div className="preview-scroll" tabIndex={0} aria-label="Import preview"><table>
          <thead><tr>{["Row","Name","Mobile","Plan","Fee (₹)","Joining date","Next due","Result"].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{preview.rows.map(r=><tr key={r.row}><td>{r.row}</td><td>{r.name}</td><td>{r.mobile}</td><td>{r.plan}</td><td>{r.fee}</td><td>{r.joined}</td><td>{r.due}</td>
            <td className={r.errors.length?"invalid":""}>{r.errors.join(" ")||"Ready"}</td></tr>)}</tbody>
        </table></div>
        <p>Imported members start active, with WhatsApp reminders off and an empty payment history.</p>
        <button className="cta" disabled={busy||!preview.valid} onClick={()=>processFile(true)}>Confirm import of {preview.valid} members</button>
      </div>}
    </section>
    <section className="dir-card"><h2><FileSpreadsheet size={20}/>Download reports</h2>
      <label>Payment month<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label>
      <p>Includes payment history and totals for cash and UPI received in the selected month.</p>
      {month && <a className="download" href={"/api/owner/reports/monthly?month="+encodeURIComponent(month)} download><Download size={16}/>Monthly payment report</a>}
      <hr/><h3>Outstanding fees</h3><p>Active members with fees due today or overdue, as of today in India.</p>
      <a className="download" href="/api/owner/reports/outstanding" download><Download size={16}/>Outstanding fees report</a>
    </section>
  </>;
}
