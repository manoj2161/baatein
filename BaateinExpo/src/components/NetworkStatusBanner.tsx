import { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { useAppTheme } from "@/context/ThemeContext";

const PING_URL = "https://baatein-1nk3.onrender.com/api";
export default function NetworkStatusBanner(){
 const {colors}=useAppTheme(); const [offline,setOffline]=useState(false); const [showRestored,setShowRestored]=useState(false); const previous=useRef<boolean|null>(null);
 useEffect(()=>{let active=true;let timer:ReturnType<typeof setInterval>|undefined;let restoreTimer:ReturnType<typeof setTimeout>|undefined;
 const check=async()=>{let online=false;try{const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7000);await fetch(PING_URL,{method:"GET",signal:controller.signal});clearTimeout(timeout);online=true;}catch{online=false;}if(!active)return;const wasOffline=previous.current===false;previous.current=online;setOffline(!online);if(online&&wasOffline){setShowRestored(true);if(restoreTimer)clearTimeout(restoreTimer);restoreTimer=setTimeout(()=>setShowRestored(false),2500);}};
 check();timer=setInterval(check,12000);const sub=AppState.addEventListener("change",state=>{if(state==="active")check();});return()=>{active=false;if(timer)clearInterval(timer);if(restoreTimer)clearTimeout(restoreTimer);sub.remove();};},[]);
 if(!offline&&!showRestored)return null;return <View style={{backgroundColor:offline?colors.danger:colors.primary,paddingVertical:8,paddingHorizontal:14}}><Text style={{color:"#fff",textAlign:"center",fontSize:12,fontWeight:"700"}}>{offline?"You're offline. Check your internet connection.":"Connection restored."}</Text></View>;
}
