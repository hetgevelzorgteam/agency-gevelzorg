import {randomUUID} from 'node:crypto';
import {database,query,one} from './db';
import {AppError} from './security';
export async function saveBusinessDocument(input:{id?:string;kind:string;title:string;body:string;source:string;approved:boolean;restoreRevision?:number},actor:string){
 const id=input.id||randomUUID();
 await (await database()).transaction(async tx=>{
  await tx.query("INSERT INTO business_documents(id,company_id,kind,title) VALUES($1,'gevelzorg',$2,$3) ON CONFLICT DO NOTHING",[id,input.kind,input.title]);
  const doc=(await tx.query<{current_revision:number}>("SELECT current_revision FROM business_documents WHERE id=$1 AND company_id='gevelzorg' FOR UPDATE",[id])).rows[0];if(!doc)throw new AppError(404,'Document ontbreekt.');
  const last=(await tx.query<{count:number}>('SELECT count(*)::int count FROM document_revisions WHERE document_id=$1',[id])).rows[0];
  const revision=last.count?doc.current_revision+1:1;
  let body=input.body,source=input.source,approved=input.approved;
  if(input.restoreRevision){const old=(await tx.query<{body:string;source:string;approved:boolean}>('SELECT * FROM document_revisions WHERE document_id=$1 AND revision=$2',[id,input.restoreRevision])).rows[0];if(!old)throw new AppError(404,'Documentversie ontbreekt.');body=old.body;source='Herstel van versie '+input.restoreRevision+' · '+old.source;approved=old.approved;}
  await tx.query('INSERT INTO document_revisions(document_id,revision,body,source,approved,actor_id) VALUES($1,$2,$3,$4,$5,$6)',[id,revision,body,source,approved,actor]);
  await tx.query('UPDATE business_documents SET title=$2,kind=$3,current_revision=$4 WHERE id=$1',[id,input.title,input.kind,revision]);
 });return {id};
}
export async function approvedDocuments(){return query("SELECT d.id,d.title,d.kind,r.body,r.source,r.revision FROM business_documents d JOIN document_revisions r ON r.document_id=d.id AND r.revision=d.current_revision WHERE d.company_id='gevelzorg' AND r.approved ORDER BY d.created_at DESC LIMIT 15");}
