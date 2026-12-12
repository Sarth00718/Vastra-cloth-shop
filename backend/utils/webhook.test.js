import assert from 'node:assert/strict';
import test from 'node:test';
import crypto from 'node:crypto';
import express from 'express';
import {paymentWebhook} from '../controllers/orderController.js';
test('Webhook verifies raw body before processing',async t=>{
 process.env.RAZORPAY_WEBHOOK_SECRET='test-only';
 const app=express();
 app.post('/',express.raw({type:'application/json'}),paymentWebhook);
 const server=app.listen(0,'127.0.0.1');
 await new Promise(r=>server.once('listening',r));
 t.after(()=>server.close());
 const payload='{"event":"other"}';
 const signature=crypto.createHmac('sha256','test-only').update(payload).digest('hex');
 async function send(body){
  const res=await fetch('http://127.0.0.1:'+server.address().port,{method:'POST',body,headers:{'content-type':'application/json','x-razorpay-signature':signature}});
  return res.status;
 }
 assert.equal(await send(payload),204);
 assert.equal(await send(payload+' '),400);
});
