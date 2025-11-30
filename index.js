// SmartEdu Backend v2 - Secure Version
// Deploy to Render, Vercel, or Railway. Set OPENAI_API_KEY in environment.
// CORS allowed origin defaults to https://smartedutools.org but can be overridden with ALLOWED_ORIGIN env var.

const express = require('express');
const fetch = require('node-fetch');
const rateLimit = require('express-rate-limit');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json({limit: '50kb'}));

// Allowed origin - default to the user's domain
const DEFAULT_ALLOWED = 'https://smartedutools.org';
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN || DEFAULT_ALLOWED).trim();

// Setup CORS to allow only the specified origin
const corsOptions = {
  origin: function(origin, callback){
    // Allow requests with no origin (server-to-server) or from the allowed origin
    if(!origin || origin === ALLOWED_ORIGIN) return callback(null, true);
    return callback(new Error('CORS policy: This origin is not allowed: ' + origin));
  }
};
app.use(cors(corsOptions));

// Basic rate limiting to prevent abuse
const limiter = rateLimit({ windowMs: 60*1000, max: 30 });
app.use(limiter);

const OPENAI_KEY = process.env.OPENAI_API_KEY;
if(!OPENAI_KEY) console.warn("OPENAI_API_KEY not set in environment.");

// usage file
const usagePath = path.join(__dirname, 'usage.json');
function readUsage(){
  try{ return JSON.parse(fs.readFileSync(usagePath,'utf8')||'{}'); }catch(e){ return { count:0 }; }
}
function incUsage(){
  const u = readUsage();
  u.count = (u.count||0) + 1;
  try{ fs.writeFileSync(usagePath, JSON.stringify(u), 'utf8'); }catch(e){ console.error('Failed to write usage',e); }
}

// Helper: call OpenAI Chat Completions
async function callOpenAI(body){
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type':'application/json', 'Authorization':'Bearer ' + OPENAI_KEY },
    body: JSON.stringify(body)
  });
  return await r.json();
}

app.post('/generate-quiz', async (req, res) => {
  try {
    const { topic, num_questions } = req.body;
    if(!topic) return res.status(400).json({error:'topic required'});
    const num = Math.min(Math.max(parseInt(num_questions||5,10),1),20);

    const system = "You are an assistant that outputs strictly valid JSON. Return an object with a key 'questions' containing an array. Each question object must have: q (string), options (object with a,b,c,d) and correct (one of 'a','b','c','d').";
    const user = `Create ${num} multiple choice questions about "${topic}" for school students. Provide exactly 4 options labeled a-d and the correct key. Return JSON only.`;

    const body = { model: 'gpt-4o-mini', messages:[{role:'system',content:system},{role:'user',content:user}], temperature:0.2, max_tokens:900 };
    const data = await callOpenAI(body);
    const text = data?.choices?.[0]?.message?.content || '';
    const first = text.indexOf('{') !== -1 ? text.indexOf('{') : text.indexOf('[');
    const sub = first !== -1 ? text.substring(first) : text;
    let parsed;
    try { parsed = JSON.parse(sub); }
    catch(e) { return res.json({ raw: text }); }

    // normalize to questions array
    const questions = parsed.questions || parsed;
    incUsage();
    return res.json({ questions });
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/generate-certificate', (req, res) => {
  try {
    const { name, course, date } = req.body;
    if(!name || !course) return res.status(400).json({ error: 'name and course required' });
    const cert = { name: String(name).trim(), course: String(course).trim(), date: date || new Date().toLocaleDateString() };
    incUsage();
    return res.json({ certificate: cert });
  } catch(err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

app.get('/usage', (req, res) => {
  res.json(readUsage());
});

app.get('/health', (req,res)=> res.json({ok:true, allowed_origin: ALLOWED_ORIGIN}));

const port = process.env.PORT || 3000;
app.listen(port, ()=> console.log('SmartEdu backend v2 listening on', port));
