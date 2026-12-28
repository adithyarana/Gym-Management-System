"use client";
import {useState,type FormEvent} from "react";
import {submit} from "../actions";

export function PlatformQr({initialImage}:{initialImage:string|null}) {
  const [image,setImage]=useState(initialImage);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const file=new FormData(form).get("qr");
    if (!(file instanceof File) || !file.size || file.size>1024*1024) {
      setMessage("Choose a PNG or JPEG up to 1 MB.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const reader=new FileReader();
      const url=await new Promise<string>((resolve,reject)=>{
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=()=>reject(new Error("Could not read this image."));
        reader.readAsDataURL(file);
      });
      await submit("/admin/payment-qr",{qr:url.split(",")[1]},"PUT");
      setImage(url);
      form.reset();
      setMessage("Payment QR saved to owner dashboards.");
    } catch(error) {setMessage((error as Error).message)}
    finally {setBusy(false)}
  }
  return <section id="subscription-payment-qr" className="panel mt-6 scroll-mt-4">
    <h2 className="text-xl font-bold">Subscription payment QR</h2>
    <p className="my-3">Gym owners use this QR to pay you their monthly platform fee.</p>
    {image && <img src={image} alt="Current subscription payment QR" width={160} className="mb-3"/>}
    <form onSubmit={save} className="grid max-w-md gap-3">
      <label>UPI QR image (PNG or JPEG, up to 1 MB)<input name="qr" type="file" accept="image/png,image/jpeg" required/></label>
      <button className="primary" disabled={busy}>{busy?"Saving…":"Save payment QR"}</button>
    </form>
    <p role="status" className="mt-2">{message}</p>
  </section>;
}
