// ChatApp - Full WhatsApp-style 1-on-1 chat
// Connects to backend at REACT_APP_API_URL or localhost:3001

import { useState, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

// On Railway, the frontend and backend are on the same domain
const API = process.env.REACT_APP_API_URL || window.location.origin;

// ─── Helpers ──────────────────────────────────────────────────────────────────
const COLORS = ["#00e5a0","#ff6b6b","#ffd93d","#6bceff","#c77dff","#ff9f43","#48dbfb","#a29bfe"];
function hashColor(s) { let h=0; for(let c of s) h=c.charCodeAt(0)+((h<<5)-h); return COLORS[Math.abs(h)%COLORS.length]; }
function fmtTime(ts) { return new Date(ts*1000).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"}); }
function fmtDate(ts) {
  const d = new Date(ts*1000), now = new Date();
  if(d.toDateString()===now.toDateString()) return "Vandaag";
  const y = new Date(now); y.setDate(y.getDate()-1);
  if(d.toDateString()===y.toDateString()) return "Gisteren";
  return d.toLocaleDateString("nl-NL",{day:"numeric",month:"short"});
}

function Avatar({name,size=40,online=false}) {
  return (
    <div style={{position:"relative",flexShrink:0}}>
      <div style={{width:size,height:size,borderRadius:"50%",background:`linear-gradient(135deg,${hashColor(name)},${hashColor(name+"x")})`,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:size*.38,color:"#0a0e17",fontFamily:"'Syne',sans-serif"}}>
        {name[0].toUpperCase()}
      </div>
      {online && <div style={{position:"absolute",bottom:1,right:1,width:size*.28,height:size*.28,borderRadius:"50%",background:"#00e5a0",border:"2px solid #0a0e17"}}/>}
    </div>
  );
}

// ─── API calls ────────────────────────────────────────────────────────────────
async function apiPost(path, body, token) {
  const r = await fetch(API+path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
  return r.json();
}
async function apiGet(path, token) {
  const r = await fetch(API+path,{headers:{Authorization:`Bearer ${token}`}});
  return r.json();
}

// ─── Auth Screen ──────────────────────────────────────────────────────────────
function AuthScreen({onLogin}) {
  const [mode,setMode] = useState("login");
  const [username,setUsername] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [loading,setLoading] = useState(false);

  async function submit() {
    setError(""); setLoading(true);
    const res = await apiPost(`/api/${mode}`,{username,password});
    setLoading(false);
    if(res.error) setError(res.error);
    else onLogin(res.token,res.username);
  }

  return (
    <div style={{minHeight:"100vh",background:"#0a0e17",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'DM Mono',monospace",padding:16,backgroundImage:"radial-gradient(ellipse at 30% 20%,#00e5a015 0%,transparent 55%),radial-gradient(ellipse at 80% 80%,#c77dff10 0%,transparent 50%)"}}>
      <style>{css}</style>
      <div style={{width:"100%",maxWidth:380}}>
        <div style={{textAlign:"center",marginBottom:40}}>
          <div style={{width:60,height:60,borderRadius:18,background:"linear-gradient(135deg,#00e5a0,#00b386)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" stroke="#0a0e17" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <h1 style={{color:"#f0f6fc",fontFamily:"'Syne',sans-serif",fontWeight:800,fontSize:28,margin:0,letterSpacing:"-1px"}}>chatapp</h1>
          <p style={{color:"#484f58",fontSize:13,marginTop:6}}>Geen nummer. Geen email. Alleen jij.</p>
        </div>

        <div style={{background:"#161b22",border:"1px solid #21262d",borderRadius:20,padding:32,boxShadow:"0 0 80px #00e5a010"}}>
          <div style={{display:"flex",background:"#0a0e17",borderRadius:12,padding:4,marginBottom:28}}>
            {["login","register"].map(m=>(
              <button key={m} onClick={()=>{setMode(m);setError("");}} style={{flex:1,padding:"9px",borderRadius:9,border:"none",background:mode===m?"#21262d":"transparent",color:mode===m?"#f0f6fc":"#484f58",fontFamily:"'DM Mono',monospace",fontSize:13,cursor:"pointer",transition:"all 0.15s"}}>
                {m==="login"?"Inloggen":"Registreren"}
              </button>
            ))}
          </div>

          <div style={{marginBottom:16}}>
            <label style={{color:"#8b949e",fontSize:12,display:"block",marginBottom:6}}>USERNAME</label>
            <div style={{display:"flex",alignItems:"center",background:"#0a0e17",border:`1px solid ${error?"#ff6b6b":"#21262d"}`,borderRadius:12,overflow:"hidden"}}>
              <span style={{padding:"0 12px",color:"#00e5a0",fontSize:15}}>@</span>
              <input value={username} onChange={e=>setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g,""))} onKeyDown={e=>e.key==="Enter"&&submit()} placeholder="jouw_username" style={{flex:1,background:"transparent",border:"none",color:"#f0f6fc",padding:"13px 12px 13px 0",fontSize:14,fontFamily:"'DM Mono',monospace"}} autoFocus/>
            </div>
          </div>

          <div style={{marginBottom:20}}>
            <label style={{color:"#8b949e",fontSize:12,display:"block",marginBottom:6}}>WACHTWOORD</label>
            <input value={password} onChange={e=>setPassword(e.target.value)} onKeyDown={e=>e.key==="Enter"&&submit()} type="password" placeholder="••••••••" style={{width:"100%",background:"#0a0e17",border:`1px solid ${error?"#ff6b6b":"#21262d"}`,borderRadius:12,color:"#f0f6fc",padding:"13px 16px",fontSize:14,fontFamily:"'DM Mono',monospace",boxSizing:"border-box"}}/>
          </div>

          {error && <div style={{background:"#ff6b6b15",border:"1px solid #ff6b6b30",borderRadius:10,padding:"10px 14px",color:"#ff6b6b",fontSize:13,marginBottom:16}}>{error}</div>}

          <button onClick={submit} disabled={loading||!username||!password} className="btn-primary" style={{width:"100%",padding:14,borderRadius:12,border:"none",background:"linear-gradient(135deg,#00e5a0,#00c896)",color:"#0a0e17",fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:15,cursor:loading||!username||!password?"not-allowed":"pointer",opacity:loading||!username||!password?0.5:1,transition:"all 0.15s"}}>
            {loading?"Even wachten...":(mode==="login"?"Inloggen":"Account aanmaken")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [token,setToken] = useState(()=>localStorage.getItem("chat_token"));
  const [me,setMe] = useState(()=>localStorage.getItem("chat_username"));
  const [socket,setSocket] = useState(null);
  const [onlineUsers,setOnlineUsers] = useState([]);
  const [conversations,setConversations] = useState([]);
  const [activeChat,setActiveChat] = useState(null);
  const [messages,setMessages] = useState([]);
  const [msgInput,setMsgInput] = useState("");
  const [typing,setTyping] = useState(false);
  const [searchQ,setSearchQ] = useState("");
  const [searchResults,setSearchResults] = useState([]);
  const [showSearch,setShowSearch] = useState(false);
  const [mobileView,setMobileView] = useState("list"); // list | chat
  const bottomRef = useRef(null);
  const typingTimer = useRef(null);

  function handleLogin(t,u) {
    localStorage.setItem("chat_token",t);
    localStorage.setItem("chat_username",u);
    setToken(t); setMe(u);
  }
  function logout() {
    localStorage.removeItem("chat_token"); localStorage.removeItem("chat_username");
    setToken(null); setMe(null); socket?.disconnect();
  }

  // Connect socket
  useEffect(()=>{
    if(!token) return;
    const s = io(API,{auth:{token}});
    s.on("connect",()=>setSocket(s));
    s.on("online_users",users=>setOnlineUsers(users));
    s.on("new_message",msg=>{
      setMessages(prev=>{
        if(prev.some(m=>m.id===msg.id)) return prev;
        return [...prev,msg];
      });
      setConversations(prev=>{
        const other = msg.sender===me?msg.receiver:msg.sender;
        const exists = prev.find(c=>c.other_user===other);
        if(exists) return prev.map(c=>c.other_user===other?{...c,content:msg.content,created_at:msg.created_at,unread:msg.sender!==me?c.unread+1:c.unread}:c).sort((a,b)=>b.created_at-a.created_at);
        return [{other_user:other,content:msg.content,created_at:msg.created_at,unread:msg.sender!==me?1:0},...prev];
      });
    });
    s.on("message_sent",msg=>{
      setMessages(prev=>{
        if(prev.some(m=>m.id===msg.id)) return prev;
        return [...prev,msg];
      });
      setConversations(prev=>{
        const other = msg.receiver;
        const exists = prev.find(c=>c.other_user===other);
        if(exists) return prev.map(c=>c.other_user===other?{...c,content:msg.content,created_at:msg.created_at}:c).sort((a,b)=>b.created_at-a.created_at);
        return [{other_user:other,content:msg.content,created_at:msg.created_at,unread:0},...prev];
      });
    });
    s.on("user_typing",({from,isTyping})=>{ if(from===activeChat) setTyping(isTyping); });
    s.on("connect_error",()=>logout());
    return ()=>s.disconnect();
  },[token]);

  // Load conversations
  useEffect(()=>{
    if(!token) return;
    apiGet("/api/conversations",token).then(data=>{ if(Array.isArray(data)) setConversations(data); });
  },[token]);

  // Load messages when activeChat changes
  useEffect(()=>{
    if(!activeChat||!token) return;
    apiGet(`/api/messages/${activeChat}`,token).then(data=>{
      if(Array.isArray(data)) setMessages(data);
      setConversations(prev=>prev.map(c=>c.other_user===activeChat?{...c,unread:0}:c));
    });
  },[activeChat]);

  // Scroll to bottom
  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  // Search users
  useEffect(()=>{
    if(!searchQ.trim()||!token) { setSearchResults([]); return; }
    const t=setTimeout(()=>apiGet(`/api/users/search?q=${encodeURIComponent(searchQ)}`,token).then(r=>{ if(Array.isArray(r)) setSearchResults(r); }),300);
    return ()=>clearTimeout(t);
  },[searchQ]);

  function sendMessage() {
    if(!msgInput.trim()||!activeChat||!socket) return;
    socket.emit("send_message",{to:activeChat,content:msgInput.trim()});
    setMsgInput("");
    socket.emit("typing",{to:activeChat,isTyping:false});
  }

  function handleTyping(val) {
    setMsgInput(val);
    if(!socket||!activeChat) return;
    socket.emit("typing",{to:activeChat,isTyping:true});
    clearTimeout(typingTimer.current);
    typingTimer.current=setTimeout(()=>socket.emit("typing",{to:activeChat,isTyping:false}),1500);
  }

  function openChat(user) {
    setActiveChat(user); setMessages([]); setShowSearch(false); setSearchQ(""); setMobileView("chat");
  }

  if(!token) return <AuthScreen onLogin={handleLogin}/>;

  // Group messages by date
  const grouped = [];
  let lastDate = null;
  messages.forEach(msg=>{
    const d=fmtDate(msg.created_at);
    if(d!==lastDate){grouped.push({type:"date",label:d,id:"d"+msg.created_at});lastDate=d;}
    grouped.push({...msg,type:"msg"});
  });

  const totalUnread = conversations.reduce((s,c)=>s+(c.unread||0),0);

  return (
    <div style={{height:"100vh",display:"flex",background:"#0a0e17",fontFamily:"'DM Mono',monospace",overflow:"hidden"}}>
      <style>{css}</style>

      {/* ── Sidebar ── */}
      <div style={{width:320,borderRight:"1px solid #21262d",display:"flex",flexDirection:"column",flexShrink:0,background:"#0d1219",...(mobileView==="chat"?{display:"none"}:{})}}>
        {/* Header */}
        <div style={{padding:"16px 16px 12px",borderBottom:"1px solid #21262d",display:"flex",alignItems:"center",gap:10}}>
          <Avatar name={me} size={38}/>
          <div style={{flex:1,minWidth:0}}>
            <div style={{color:"#f0f6fc",fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:15,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>@{me}</div>
            <div style={{color:"#00e5a0",fontSize:11}}>● online</div>
          </div>
          <button onClick={()=>setShowSearch(v=>!v)} style={{background:showSearch?"#21262d":"transparent",border:"1px solid #21262d",borderRadius:10,padding:"7px 10px",cursor:"pointer",color:"#8b949e",fontSize:16,display:"flex",alignItems:"center",transition:"all 0.15s"}} title="Nieuw gesprek">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/><path d="m21 21-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>
          </button>
          <button onClick={logout} style={{background:"transparent",border:"1px solid #21262d",borderRadius:10,padding:"7px 10px",cursor:"pointer",color:"#8b949e",fontSize:12,transition:"all 0.15s"}} title="Uitloggen">✕</button>
        </div>

        {/* Search */}
        {showSearch && (
          <div style={{padding:"12px 12px 8px",borderBottom:"1px solid #21262d"}}>
            <input value={searchQ} onChange={e=>setSearchQ(e.target.value)} placeholder="Zoek gebruiker..." style={{width:"100%",background:"#0a0e17",border:"1px solid #21262d",borderRadius:10,color:"#f0f6fc",padding:"10px 14px",fontSize:13,fontFamily:"'DM Mono',monospace",boxSizing:"border-box"}} autoFocus/>
            {searchResults.length>0 && (
              <div style={{marginTop:8,display:"flex",flexDirection:"column",gap:2}}>
                {searchResults.map(u=>(
                  <div key={u} onClick={()=>openChat(u)} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 10px",borderRadius:10,cursor:"pointer",background:"#21262d15"}} className="conv-item">
                    <Avatar name={u} size={34} online={onlineUsers.includes(u)}/>
                    <div>
                      <div style={{color:"#f0f6fc",fontSize:13}}>@{u}</div>
                      <div style={{color:onlineUsers.includes(u)?"#00e5a0":"#484f58",fontSize:11}}>{onlineUsers.includes(u)?"online":"offline"}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {searchQ && searchResults.length===0 && <p style={{color:"#484f58",fontSize:12,padding:"8px 4px"}}>Geen gebruiker gevonden</p>}
          </div>
        )}

        {/* Conversation list */}
        <div style={{flex:1,overflowY:"auto",padding:"8px 0"}}>
          {conversations.length===0 && (
            <div style={{padding:"40px 24px",textAlign:"center",color:"#484f58"}}>
              <div style={{fontSize:36,marginBottom:12}}>💬</div>
              <div style={{fontSize:13}}>Geen gesprekken.<br/>Zoek een gebruiker om te starten.</div>
            </div>
          )}
          {conversations.map(c=>(
            <div key={c.other_user} onClick={()=>openChat(c.other_user)} className="conv-item" style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",cursor:"pointer",background:activeChat===c.other_user?"#161b22":"transparent",borderLeft:`2px solid ${activeChat===c.other_user?"#00e5a0":"transparent"}`,transition:"all 0.1s"}}>
              <Avatar name={c.other_user} size={44} online={onlineUsers.includes(c.other_user)}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{color:"#f0f6fc",fontWeight:500,fontSize:14,fontFamily:"'Syne',sans-serif"}}>@{c.other_user}</span>
                  <span style={{color:"#484f58",fontSize:11}}>{fmtTime(c.created_at)}</span>
                </div>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:2}}>
                  <span style={{color:"#8b949e",fontSize:12,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:160}}>{c.content}</span>
                  {c.unread>0 && <span style={{background:"#00e5a0",color:"#0a0e17",borderRadius:20,padding:"1px 7px",fontSize:11,fontWeight:700,flexShrink:0,marginLeft:6}}>{c.unread}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Chat Area ── */}
      <div style={{flex:1,display:"flex",flexDirection:"column",minWidth:0,...(mobileView==="list"&&window.innerWidth<600?{display:"none"}:{})}}>
        {!activeChat ? (
          <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",color:"#484f58",gap:16}}>
            <div style={{width:80,height:80,borderRadius:24,background:"#161b22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:36}}>💬</div>
            <div style={{textAlign:"center"}}>
              <div style={{color:"#8b949e",fontSize:16,fontFamily:"'Syne',sans-serif",fontWeight:600}}>Selecteer een gesprek</div>
              <div style={{fontSize:13,marginTop:6}}>of zoek een gebruiker om te starten</div>
            </div>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div style={{padding:"0 20px",height:60,borderBottom:"1px solid #21262d",display:"flex",alignItems:"center",gap:12,background:"#0d1219",flexShrink:0}}>
              {window.innerWidth<600 && (
                <button onClick={()=>setMobileView("list")} style={{background:"none",border:"none",color:"#8b949e",cursor:"pointer",padding:"4px 8px 4px 0",fontSize:18}}>‹</button>
              )}
              <Avatar name={activeChat} size={36} online={onlineUsers.includes(activeChat)}/>
              <div>
                <div style={{color:"#f0f6fc",fontFamily:"'Syne',sans-serif",fontWeight:700,fontSize:15}}>@{activeChat}</div>
                <div style={{color:typing?"#00e5a0":onlineUsers.includes(activeChat)?"#00e5a0":"#484f58",fontSize:11,transition:"color 0.2s"}}>
                  {typing?"aan het typen...":onlineUsers.includes(activeChat)?"online":"offline"}
                </div>
              </div>
            </div>

            {/* Messages */}
            <div style={{flex:1,overflowY:"auto",padding:"16px 20px",display:"flex",flexDirection:"column",gap:2,background:"#0a0e17"}}>
              {grouped.map((item,i)=>{
                if(item.type==="date") return (
                  <div key={item.id} style={{textAlign:"center",margin:"12px 0 4px"}}>
                    <span style={{background:"#161b22",color:"#484f58",fontSize:11,padding:"4px 12px",borderRadius:20}}>{item.label}</span>
                  </div>
                );
                const isMe = item.sender===me;
                const prev = grouped[i-1];
                const grouped_ = prev?.type==="msg"&&prev.sender===item.sender&&(item.created_at-prev.created_at)<60;
                return (
                  <div key={item.id} style={{display:"flex",flexDirection:isMe?"row-reverse":"row",alignItems:"flex-end",gap:8,marginTop:grouped_?1:8}}>
                    {!isMe && <div style={{width:28,flexShrink:0}}>{!grouped_&&<Avatar name={item.sender} size={28}/>}</div>}
                    <div style={{maxWidth:"68%",display:"flex",flexDirection:"column",alignItems:isMe?"flex-end":"flex-start"}}>
                      <div style={{background:isMe?"linear-gradient(135deg,#00e5a0,#00c896)":"#161b22",color:isMe?"#0a0e17":"#f0f6fc",borderRadius:isMe?"18px 18px 4px 18px":"18px 18px 18px 4px",padding:"10px 14px",fontSize:14,lineHeight:1.5,wordBreak:"break-word",boxShadow:isMe?"0 2px 12px #00e5a025":"none"}}>
                        {item.content}
                      </div>
                      <span style={{color:"#484f58",fontSize:11,marginTop:3,paddingLeft:4,paddingRight:4}}>{fmtTime(item.created_at)}{isMe&&<span style={{marginLeft:4,color:"#00e5a060"}}>✓</span>}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef}/>
            </div>

            {/* Input */}
            <div style={{padding:"12px 16px 16px",borderTop:"1px solid #21262d",background:"#0d1219",flexShrink:0}}>
              <div style={{display:"flex",gap:10,alignItems:"center",background:"#161b22",border:"1px solid #21262d",borderRadius:16,padding:"8px 8px 8px 16px"}}>
                <input value={msgInput} onChange={e=>handleTyping(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&sendMessage()} placeholder={`Bericht naar @${activeChat}…`} style={{flex:1,background:"transparent",border:"none",color:"#f0f6fc",fontSize:14,fontFamily:"'DM Mono',monospace"}} autoFocus/>
                <button onClick={sendMessage} disabled={!msgInput.trim()} style={{width:38,height:38,borderRadius:12,background:msgInput.trim()?"linear-gradient(135deg,#00e5a0,#00c896)":"#21262d",border:"none",cursor:msgInput.trim()?"pointer":"default",display:"flex",alignItems:"center",justifyContent:"center",transition:"all 0.15s",flexShrink:0}}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M22 2L11 13" stroke={msgInput.trim()?"#0a0e17":"#484f58"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M22 2L15 22L11 13L2 9L22 2Z" fill={msgInput.trim()?"#0a0e17":"none"} stroke={msgInput.trim()?"#0a0e17":"#484f58"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const css = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Syne:wght@600;700;800&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  body{background:#0a0e17;}
  ::-webkit-scrollbar{width:4px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:#21262d;border-radius:4px;}
  input:focus{outline:none;}
  .conv-item:hover{background:#161b22 !important;}
  .btn-primary:hover{filter:brightness(1.1);transform:translateY(-1px);}
  .btn-primary:active{transform:translateY(0);}
`;
