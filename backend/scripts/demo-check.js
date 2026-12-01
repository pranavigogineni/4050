// Read-only preflight; does not create bookings or send messages.
const { createPool, THEATRE_TIMEZONE } = require('../db/connection');
const nodemailer = require('nodemailer');
async function main() {
  const pool = createPool();
  try {
    const { rows: [schedule] } = await pool.query(`SELECT count(*)::int AS screenings,
      min(show_date)::text AS first_date,max(show_date)::text AS last_date FROM shows
      WHERE starts_at>now() AT TIME ZONE $1`, [THEATRE_TIMEZONE]);
    console.log('Database: connected. Upcoming schedule:', JSON.stringify(schedule));
    if (!schedule.screenings) { console.log('ACTION: run npm run seed --prefix backend.'); process.exitCode=1; }
    if (!process.env.SMTP_HOST) { console.log('SMTP: not configured.'); process.exitCode=1; }
    else {
      const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),
        secure:process.env.SMTP_SECURE==='true',requireTLS:true,
        auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}:undefined,
        connectionTimeout:10000,socketTimeout:15000});
      try { await transport.verify(); console.log('SMTP: connection/authentication verified; inbox delivery requires a demo booking.'); }
      catch { console.log('SMTP: connection/authentication failed. Check server settings.');process.exitCode=1; }
      finally { transport.close(); }
    }
    if (!process.env.AI_MODEL) { console.log('AI: no model configured; recommendations currently use the labeled fallback.'); process.exitCode=1; }
    else {
      const { OllamaAdapter }=require('../recommendations/service');
      try {
        const ids=await new OllamaAdapter().rank([{id:1,title:'Demo Adventure',genres:['Adventure']}],{favorites:[],watched:[]});
        console.log('AI: live inference verified; valid movie IDs:',ids.join(','));
      } catch { console.log('AI: live inference failed. Check AI_MODEL, AI_BASE_URL and the provider.');process.exitCode=1; }
    }
  } finally {await pool.end();}
}
main().catch(()=>{console.error('Preflight failed: check database connectivity and configuration.');process.exitCode=1;});
