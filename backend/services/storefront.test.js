import test from "node:test"
import assert from "node:assert/strict"
import {Storefront,validMedia} from "../models/storefront.js"
import {visible} from "./storefront.js"
import express from "express"
import cookieParser from "cookie-parser"
import router from "../routes/storefront.js"

test("only active content and reachable anchors are published",()=>{
 const doc=new Storefront({brand:"Test",menus:[{label:"Arrivals",href:"/#latest"},{label:"Hidden",href:"/#hidden"}],sections:[{anchor:"latest",kind:"arrivals",label:"Latest"},{anchor:"hidden",kind:"film",label:"Hidden",enabled:false}],tickers:[{label:"B"},{label:"A"},{label:"Private",enabled:false}]})
 const page=visible(doc.toObject())
 assert.deepEqual(page.menus.map(m=>m.label),["Arrivals"])
 assert.deepEqual(page.tickers.map(t=>t.label),["B","A"])
 assert.equal(doc.tickers.length,3)
})
test("rejects external links, duplicate anchors, mismatched calls to action and unsafe uploads",async()=>{
 const section={kind:"rail",anchor:"rail",label:"Rack"}
 for(const content of [{menus:[{label:"External",href:"//example.org"}]},{sections:[section,section]},{sections:[{...section,cta:"Open"}]},{stories:[{label:"External",media:"https://example.org/file.webp"}]}]){
 await assert.rejects(new Storefront({brand:"Store",...content}).validate(),{name:"ValidationError"})
 }
 assert.equal(validMedia("javascript:alert(1)"),false)
})
test("admin read, publish and upload require authentication",async t=>{
 const app=express().use(cookieParser()).use(router)
 const server=app.listen(0,"127.0.0.1")
 await new Promise(resolve=>server.once("listening",resolve))
 t.after(()=>server.close())
 for(const [method,path] of [["GET","admin"],["PUT","admin"],["POST","media"]]){
 const r=await fetch("http://127.0.0.1:"+server.address().port+"/"+path,{method})
 assert.equal(r.status,401)
 }
})
