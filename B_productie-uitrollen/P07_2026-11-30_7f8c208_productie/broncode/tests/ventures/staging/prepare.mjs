import {cp,mkdir,copyFile,writeFile,readFile} from "node:fs/promises";
import {resolve,join} from "node:path";
const root=process.cwd();
const out=resolve(root,".agency-data/ventures/acceptance-host");
await mkdir(out,{recursive:true});
async function file(name,body){
  const dest=join(out,name);
  await mkdir(resolve(dest,".."),{recursive:true});
  await writeFile(dest,body);
}
for(const name of ["package.json","pnpm-lock.yaml","pnpm-workspace.yaml","tsconfig.json"]){
  await copyFile(join(root,name),join(out,name));
}
await cp(join(root,"src/ventures"),join(out,"src/ventures"),{recursive:true});
await mkdir(join(out,"src/lib"),{recursive:true});
for(const file of ["db.ts","schema.ts","commercial-schema.ts"])await copyFile(join(root,"src/lib",file),join(out,"src/lib",file));
await mkdir(join(out,"src/trial"),{recursive:true});
for(const file of ["acceptance.ts","workflow.ts"])await copyFile(join(root,"tests/ventures/staging",file),join(out,"src/trial",file));
await file("src/app/layout.tsx",'export default function Layout({children}:{children:React.ReactNode}){return <html lang="nl"><body>{children}</body></html>;}');
await file("src/app/page.tsx",await readFile(join(root,"tests/ventures/staging/index.template"),"utf8"));
await file("src/app/api/report/route.ts",`import {status} from "../../../trial/acceptance";export const dynamic="force-dynamic";
export async function GET(){return Response.json(await status(),{headers:{"Cache-Control":"no-store"}});}`);
await file("src/app/api/start/route.ts",`import {authorized} from "@/ventures/operations/access";
import {submit} from "../../../trial/acceptance";import {acceptanceWorkflow} from "../../../trial/workflow";import {start} from "workflow/api";
export async function POST(req:Request){if(!authorized(req,process.env.VENTURES_ACCEPTANCE_SECRET?.trim()))return new Response(null,{status:401});
return Response.json({id:await submit(async()=>(await start(acceptanceWorkflow,[])).runId)});}`);
await file("next.config.ts",`import {withWorkflow} from "workflow/next";
export default withWorkflow({serverExternalPackages:["@electric-sql/pglite","pg","kysely"],experimental:{cpus:2}});`);
await file("vercel.json",JSON.stringify({framework:"nextjs",regions:["fra1"]}));
await file(".vercelignore",".env*\n.git\nnode_modules\n.next\n.agency-data\n");
