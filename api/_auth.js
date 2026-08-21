const {createHmac,timingSafeEqual}=require('crypto');
const MAX_AGE=8*60*60;
function secret(){return process.env.ADMIN_PASSWORD||'not-configured';}
function sign(payload){return createHmac('sha256',secret()).update(payload).digest('base64url')}
function token(){const payload=`${Date.now()}`;return `${payload}.${sign(payload)}`}
function valid(req){const raw=req.headers.cookie||'';const m=raw.match(/(?:^|;\s*)admin_session=([^;]+)/);if(!m)return false;const parts=decodeURIComponent(m[1]).split('.');if(parts.length!==2)return false;const [ts,sig]=parts;if(!/^\d+$/.test(ts)||Date.now()-Number(ts)>MAX_AGE*1000||Date.now()<Number(ts))return false;const expected=sign(ts);try{return timingSafeEqual(Buffer.from(sig),Buffer.from(expected))}catch{return false}}
function setCookie(res,value){res.setHeader('Set-Cookie',`admin_session=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`)}
function clearCookie(res){res.setHeader('Set-Cookie','admin_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0')}
module.exports={token,valid,setCookie,clearCookie};
