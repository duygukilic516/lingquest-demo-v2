import { put, head } from '@vercel/blob';

async function readJsonFromUrl(url){
  const res = await fetch(url, {cache:'no-store'});
  if(!res.ok) return null;
  return await res.json();
}

export default async function handler(req, res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method === 'OPTIONS') return res.status(200).end();
  if(req.method !== 'POST') return res.status(405).json({error:'Method not allowed'});
  try{
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const sessionId = body.sessionId || `s_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const event = {
      sessionId,
      eventType: body.eventType || 'event',
      patch: body.patch || {},
      createdAt: new Date().toISOString()
    };
    const pathname = `sessions/${sessionId}.json`;
    let current = null;
    try{
      const meta = await head(pathname);
      if(meta && meta.url) current = await readJsonFromUrl(meta.url);
    }catch(e){}
    const session = current || {id:sessionId, startedAt:event.createdAt, events:[]};
    session.events = Array.isArray(session.events) ? session.events : [];
    session.events.push(event);
    Object.assign(session, event.patch || {});
    session.id = sessionId;
    session.updatedAt = event.createdAt;
    session.lastEventType = event.eventType;
    await put(pathname, JSON.stringify(session, null, 2), {
      access:'public',
      contentType:'application/json',
      allowOverwrite:true
    });
    return res.status(200).json({ok:true, sessionId});
  }catch(error){
    return res.status(500).json({ok:false, error:error.message});
  }
}
