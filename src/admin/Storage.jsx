import React, {useEffect,useRef} from "react";
import {supabase} from "./client.js";
import {mountStorage} from "./storage-dashboard.js";
import "./storage-dashboard.css";

export default function Storage({back}) {
  const root=useRef(null);
  useEffect(()=>mountStorage(root.current,async body=>{
    const {data,error}=await supabase.functions.invoke("booth-storage",{body});
    if(error){
      const response=await error.context?.json?.().catch(()=>null);
      throw Error(response?.error||"Storage unavailable. Check your connection and sign in again.");
    }
    return data;
  },true),[]);
  return <main className="adm"><div style={{maxWidth:1140,padding:"24px 16px",margin:"auto"}}>
    <button className="adm-btn ghost" onClick={back}>← Bookings</button><div ref={root}/>
  </div></main>;
}
