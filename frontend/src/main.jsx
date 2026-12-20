import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
async function request(path, options={}, token='') {
  const res = await fetch(API + path, {...options, headers:{'Content-Type':'application/json', ...(token ? {Authorization:`Bearer ${token}`} : {}), ...options.headers}});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}
const send = (path, data, token) => request(path,{method:'POST',body:JSON.stringify(data)},token);
function Icon({name}) {
  const paths = {heart:<path d="M20.8 8.6c0 4.2-8.8 10-8.8 10s-8.8-5.8-8.8-10a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z"/>, comment:<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5 9 9 0 0 1-3-.5L4 20l1.5-4A7.5 7.5 0 1 1 20 11.5Z"/>, image:<><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 5 5"/></>, send:<><path d="m3 3 18 9-18 9 4-9-4-9Z"/><path d="M7 12h14"/></>, home:<><path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/></>};
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function Avatar({name=''}) {return <span className="avatar">{name.slice(0,2).toUpperCase() || 'TS'}</span>}
function Auth({onLogin}) {
  const [signup,setSignup]=useState(false), [error,setError]=useState(''), [busy,setBusy]=useState(false), [notice,setNotice]=useState('');
  const [username,setUsername]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState('');
  async function submit(e){e.preventDefault();setError('');setBusy(true);try{
    if(signup){await send('/auth/signup',{username,email,password});setSignup(false);setPassword('');setNotice('Account created. Please log in.');}
    else {const data=await send('/auth/login',{email,password});onLogin(data);}
  }catch(e){setError(e.message)}finally{setBusy(false)}}
  return <section className="auth panel"><div className="eyebrow">YOUR COMMUNITY</div><h1>{signup?'Create an account':'Welcome back'}</h1><p>{signup?'Join the conversation in TaskSpace.':'Log in to share posts and join the conversation.'}</p>
    <form onSubmit={submit} className="stack">{signup&&<label>Username<input required minLength={3} maxLength={24} value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. alex_01"/></label>}
    <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
    <label>Password<input type="password" required minLength={8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
    {error&&<div className="error" role="alert">{error}</div>}{notice&&<div className="notice">{notice}</div>}
    <button disabled={busy}>{busy?'Please wait…':signup?'Create account':'Log in'}</button></form>
    <p className="switch">{signup?'Already registered?':'New here?'} <button className="link" onClick={()=>{setSignup(!signup);setError('');setNotice('')}}>{signup?'Log in':'Sign up'}</button></p></section>;
}
function Composer({token,user,onPost}) {
  const [text,setText]=useState(''),[image,setImage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[reading,setReading]=useState(false);
  function pick(e){const f=e.target.files[0];e.target.value='';if(!f)return;setError('');if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>2*1024*1024){setError('Choose a PNG, JPEG or WebP image up to 2 MB.');return;}setReading(true);const r=new FileReader();r.onload=()=>{setImage(String(r.result));setReading(false)};r.onerror=()=>{setError('Could not read image.');setReading(false)};r.readAsDataURL(f)}
  async function submit(e){e.preventDefault();if(!text.trim()&&!image){setError('Add text or an image.');return;}setBusy(true);setError('');try{const {post}=await send('/posts',{text,image},token);onPost(post);setText('');setImage('')}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <form className="panel composer" onSubmit={submit}><div className="compose-top"><Avatar name={user.username}/><div><strong>{user.username}</strong><small>Share with the community</small></div></div>
    <textarea value={text} maxLength={2000} onChange={e=>setText(e.target.value)} placeholder="What's on your mind?" aria-label="Post text" rows={3}/>
    {image&&<div className="preview"><img src={image} alt="Selected upload"/><button type="button" className="secondary" onClick={()=>setImage('')}>Remove image</button></div>}
    {error&&<div className="error" role="alert">{error}</div>}
    <div className="compose-actions"><label className="upload"><Icon name="image"/> Add image<input type="file" accept="image/png,image/jpeg,image/webp" onChange={pick}/></label><button disabled={busy||reading}><Icon name="send"/> {busy?'Posting…':'Post'}</button></div></form>;
}
function PostCard({post,user,token,onUpdate}) {
  const [open,setOpen]=useState(false),[comment,setComment]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const liked=post.likes.some(l=>String(l.user)===String(user?.id));
  async function like(){if(!user)return setError('Log in to like posts.');setBusy(true);setError('');try{const d=await send(`/posts/${post._id}/like`,{},token);onUpdate(d.post)}catch(e){setError(e.message)}finally{setBusy(false)}}
  async function add(e){e.preventDefault();if(!comment.trim())return;setBusy(true);setError('');try{const d=await send(`/posts/${post._id}/comments`,{text:comment},token);onUpdate(d.post);setComment('')}catch(e){setError(e.message)}finally{setBusy(false)}}
  return <article className="panel post"><div className="compose-top"><Avatar name={post.username}/><div><strong>{post.username}</strong><small>{new Date(post.createdAt).toLocaleString()}</small></div></div>
    {post.text&&<p className="post-text">{post.text}</p>}{post.image&&<img className="post-image" src={post.image} alt="Post attachment"/>}
    <div className="post-actions"><button className={'action '+(liked?'liked':'')} disabled={busy} onClick={like}><Icon name="heart"/> {post.likes.length} {post.likes.length===1?'Like':'Likes'}</button><button className="action" onClick={()=>setOpen(!open)} aria-expanded={open}><Icon name="comment"/> {post.comments.length} {post.comments.length===1?'Comment':'Comments'}</button></div>
    {error&&<div className="error" role="alert">{error}</div>}
    {open&&<div className="comments">{post.comments.map(c=><div className="comment" key={c._id}><strong>{c.username}</strong><p>{c.text}</p></div>)}
      {user?<form onSubmit={add} className="comment-form"><input value={comment} onChange={e=>setComment(e.target.value)} maxLength={500} placeholder="Write a comment…" aria-label="Comment" required/><button disabled={busy||!comment.trim()}>Send</button></form>:<small>Log in to comment.</small>}</div>}
  </article>;
}
function App(){
  const [session,setSession]=useState(()=>{try{return JSON.parse(localStorage.getItem('taskspace-session'))||null}catch{return null}});
  const [posts,setPosts]=useState([]),[cursor,setCursor]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[authOpen,setAuthOpen]=useState(false);
  function login(data){localStorage.setItem('taskspace-session',JSON.stringify(data));setSession(data);setAuthOpen(false)}
  function logout(){localStorage.removeItem('taskspace-session');setSession(null);setAuthOpen(false)}
  useEffect(()=>{let active=true;request('/posts').then(d=>{if(active){setPosts(d.posts);setCursor(d.nextCursor)}}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
  useEffect(()=>{if(session?.token)request('/auth/me',{},session.token).catch(()=>{logout()})},[]);
  async function more(){if(!cursor)return;setLoading(true);setError('');try{const d=await request('/posts?cursor='+encodeURIComponent(cursor));setPosts(p=>[...p,...d.posts.filter(x=>!p.some(y=>y._id===x._id))]);setCursor(d.nextCursor)}catch(e){setError(e.message)}finally{setLoading(false)}}
  function update(post){setPosts(p=>p.map(x=>x._id===post._id?post:x))}
  return <><header><div className="nav"><a className="brand" href="#feed"><span className="logo">T</span> TaskSpace</a><div className="nav-right">{session?<><span className="nav-name">{session.user.username}</span><button className="secondary" onClick={logout}>Log out</button></>:<button className="secondary" onClick={()=>setAuthOpen(!authOpen)}>{authOpen?'Close':'Log in / Sign up'}</button>}</div></div></header>
    <main id="feed"><div className="heading"><div className="eyebrow">COMMUNITY</div><h1>Social feed</h1><p>Discover posts and connect with other members.</p></div>
    {(!session&&authOpen)&&<Auth onLogin={login}/>}
    {session&&<Composer token={session.token} user={session.user} onPost={post=>setPosts(p=>[post,...p])}/>}
    {!session&&!authOpen&&<div className="join"><span>Join the conversation</span><button onClick={()=>setAuthOpen(true)}>Get started</button></div>}
    <div className="feed-title"><Icon name="home"/><strong>Latest posts</strong></div>
    {error&&<div className="error" role="alert">{error} <button className="link" onClick={()=>location.reload()}>Retry</button></div>}
    {posts.map(p=><PostCard key={p._id} post={p} user={session?.user} token={session?.token} onUpdate={update}/>)}
    {loading&&<p className="muted">Loading…</p>}{!loading&&!error&&!posts.length&&<div className="panel empty">No posts yet. Be the first to share!</div>}
    {cursor&&<button className="load" disabled={loading} onClick={more}>Load more</button>}
    </main><footer>TaskSpace · Community feed</footer></>;
}
createRoot(document.getElementById('root')).render(<App/>);
