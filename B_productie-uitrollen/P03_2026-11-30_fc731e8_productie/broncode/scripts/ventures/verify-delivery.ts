import { createHash } from "node:crypto";
import { resolve,relative,isAbsolute } from "node:path";
import { closeDatabase,database } from "../../src/lib/db";
import { digitalRegister } from "../../src/ventures/product";
import { snapshot,transition } from "../../src/ventures/store";
import { registerNotice } from "../../src/ventures/ted";

const root=resolve(".agency-data/ventures"),target=resolve(process.env.AGENCY_DATA_DIR || root);
const sub=relative(root,target);
if(process.env.DATABASE_URL || process.env.VERCEL || isAbsolute(sub) || sub.startsWith("..")) throw new Error("Alleen lokaal uitvoeren.");
process.env.AGENCY_DATA_DIR=target;
try {
  const result=await registerNotice("774824-2026","trading","TED-broncontrole");
  const file=Buffer.from(digitalRegister(),"utf8");
  const rows=file.toString("utf8").trim().split("\r\n").map(r=>r.split(";"));
  if(rows.length!==5 || rows.some(row=>row.length!==10)) throw new Error("Register niet volledig.");
  const digest=createHash("sha256").update(file).digest("hex");
  const state=await snapshot(), task=state.tasks.find(t=>t.id==="005-digital");
  if(!task?.result?.analysis?.includes("SHA-256 "+digest)) throw new Error("Bestand wijkt af van opgeslagen oplevering.");
  if(task.status==="review") await transition(task.id,"accept","interne-bestandscontrole",
    "Interne levering gecontroleerd: UTF-8, tien kolommen, vier documenttypen en overeenkomstige SHA-256 "+digest+". Klantlevering blijft open.");
  const db=await database();
  console.log(JSON.stringify({ted:result.notice,bytes:file.byteLength,digest,rows:rows.length-1,columns:rows[0].length,
    statuses:(await db.query("SELECT status,count(*)::int AS count FROM ventures.tasks GROUP BY status ORDER BY status")).rows},null,2));
} finally {await closeDatabase();}
