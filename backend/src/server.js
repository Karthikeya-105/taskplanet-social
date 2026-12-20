import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dotenv from 'dotenv';
dotenv.config();
const cors = require("cors");

app.use(cors({
    origin: [
        "http://localhost:5173",
        "https://frontend-team-alex1.vercel.app",
        "https://frontend-f5s8j98b0-team-alex1.vercel.app"
    ],
    credentials: true
}));

app.use(express.json());
const { MONGODB_URI, JWT_SECRET, CLIENT_URL, PORT = 5000 } = process.env;
if (!MONGODB_URI || !JWT_SECRET || JWT_SECRET.length < 32) throw new Error('Set MONGODB_URI and a JWT_SECRET of at least 32 characters.');
const app = express();
app.use(cors({ origin: CLIENT_URL ? CLIENT_URL.split(',').map(s => s.trim()) : 'http://localhost:5173' }));
app.use(express.json({ limit: '3mb' }));
const userSchema = new mongoose.Schema({ username: {type:String, required:true, unique:true, lowercase:true, trim:true, minlength:3, maxlength:24}, email:{type:String, required:true, unique:true, lowercase:true, trim:true}, password:{type:String, required:true, select:false} }, {timestamps:true});
const commentSchema = new mongoose.Schema({ user:{type:mongoose.Schema.Types.ObjectId, required:true}, username:{type:String, required:true}, text:{type:String, required:true, maxlength:500}, createdAt:{type:Date, default:Date.now} });
const postSchema = new mongoose.Schema({ author:{type:mongoose.Schema.Types.ObjectId, required:true}, username:{type:String, required:true}, text:{type:String, maxlength:2000, default:''}, image:{type:String, default:''}, likes:[{user:{type:mongoose.Schema.Types.ObjectId, required:true}, username:{type:String, required:true}, _id:false}], comments:[commentSchema] }, {timestamps:true});
postSchema.index({createdAt:-1, _id:-1});
const User = mongoose.model('User', userSchema);
const Post = mongoose.model('Post', postSchema);
const safeUser = u => ({id:u._id, username:u.username, email:u.email});
const tokenFor = u => jwt.sign({sub:String(u._id)}, JWT_SECRET, {expiresIn:'7d'});
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const auth = wrap(async (req,res,next) => {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return res.status(401).json({error:'Login required'});
  let payload; try { payload = jwt.verify(token, JWT_SECRET); } catch { return res.status(401).json({error:'Session expired. Please log in again.'}); }
  const user = await User.findById(payload.sub); if (!user) return res.status(401).json({error:'Account not found'});
  req.user = user; next();
});
const fail = (res, message, status=400) => res.status(status).json({error:message});
app.get('/api/health', (req,res) => res.json({status:'ok'}));
app.post('/api/auth/signup', wrap(async (req,res) => {
  const {username,email,password} = req.body || {};
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_]{3,24}$/.test(username.trim())) return fail(res,'Username must be 3–24 letters, numbers or underscores.');
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return fail(res,'Enter a valid email.');
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password,'utf8') > 72) return fail(res,'Password must be at least 8 characters and at most 72 bytes.');
  const user = await User.create({username:username.trim(),email:email.trim(),password:await bcrypt.hash(password,12)});
  res.status(201).json({user:safeUser(user)});
}));
app.post('/api/auth/login', wrap(async (req,res) => {
  const {email,password} = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') return fail(res,'Email and password required.');
  const user = await User.findOne({email:email.trim().toLowerCase()}).select('+password');
  if (!user || !(await bcrypt.compare(password,user.password))) return fail(res,'Invalid email or password.',401);
  res.json({token:tokenFor(user),user:safeUser(user)});
}));
app.get('/api/auth/me', auth, (req,res) => res.json({user:safeUser(req.user)}));
// Cursor uses both timestamp and ID for stable ordering, including tied timestamps.
app.get('/api/posts', wrap(async (req,res) => {
  const limit = Math.min(30, Math.max(1, parseInt(req.query.limit,10) || 10));
  const filter = {};
  if (req.query.cursor) {
    try {
      const c = JSON.parse(Buffer.from(String(req.query.cursor),'base64url').toString());
      const date = new Date(c.t); if (!mongoose.isValidObjectId(c.id) || !Number.isFinite(date.getTime())) throw Error();
      filter.$or = [{createdAt:{$lt:date}},{createdAt:date,_id:{$lt:c.id}}];
    } catch { return fail(res,'Invalid cursor.'); }
  }
  const rows = await Post.find(filter).sort({createdAt:-1,_id:-1}).limit(limit+1).lean();
  const hasMore = rows.length > limit; if (hasMore) rows.pop();
  const last = rows.at(-1);
  res.json({posts:rows,nextCursor:hasMore && last ? Buffer.from(JSON.stringify({t:last.createdAt,id:last._id})).toString('base64url') : null});
}));
app.post('/api/posts', auth, wrap(async (req,res) => {
  const {text='',image=''} = req.body || {};
  if (typeof text !== 'string' || typeof image !== 'string') return fail(res,'Invalid post.');
  const body = text.trim();
  if (!body && !image) return fail(res,'Add text or an image.');
  if (body.length > 2000) return fail(res,'Text exceeds 2000 characters.');
  // Only allow small, locally uploaded raster images; never render arbitrary URLs or SVG.
  if (image) {
    const match = image.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) return fail(res,'Use a PNG, JPEG or WebP image.');
    const bytes = Buffer.from(match[2],'base64');
    const valid = (match[1]==='png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) || (match[1]==='jpeg' && bytes[0]===255 && bytes[1]===216 && bytes[2]===255) || (match[1]==='webp' && bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP');
    if (!valid || bytes.length > 2*1024*1024) return fail(res,'Invalid image or image exceeds 2 MB.');
  }
  const post = await Post.create({author:req.user._id,username:req.user.username,text:body,image,likes:[],comments:[]});
  res.status(201).json({post});
}));
app.post('/api/posts/:id/like', auth, wrap(async (req,res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res,'Post not found.',404);
  // Atomic toggle prevents duplicate likes even with concurrent requests.
  const user = req.user._id;
  const post = await Post.findByIdAndUpdate(req.params.id,[{$set:{likes:{$cond:[{$in:[user,{$map:{input:'$likes',as:'l',in:'$$l.user'}}]},{$filter:{input:'$likes',as:'l',cond:{$ne:['$$l.user',user]}}},{$concatArrays:['$likes',[{user,username:req.user.username}]]}]}}}],{new:true});
  if (!post) return fail(res,'Post not found.',404); res.json({post});
}));
app.post('/api/posts/:id/comments', auth, wrap(async (req,res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return fail(res,'Post not found.',404);
  const text = req.body?.text;
  if (typeof text !== 'string' || !text.trim() || text.trim().length > 500) return fail(res,'Comment must be 1–500 characters.');
  const post = await Post.findByIdAndUpdate(req.params.id,{$push:{comments:{user:req.user._id,username:req.user.username,text:text.trim(),createdAt:new Date()}}},{new:true,runValidators:true});
  if (!post) return fail(res,'Post not found.',404); res.status(201).json({post});
}));
app.use((err,req,res,next) => {
  if (err.code===11000) return fail(res,'Email or username already registered.',409);
  if (err.type==='entity.too.large') return fail(res,'Request too large.',413);
  if (err instanceof SyntaxError) return fail(res,'Invalid JSON.');
  console.error(err); fail(res,'Server error. Please try again.',500);
});
await mongoose.connect(MONGODB_URI);
await User.init();
app.listen(PORT, () => console.log(`API listening on ${PORT}`));
