import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runRestoreProof} from '../src/lib/punchsite-restore-proof';

test('herstelproef: fictief dossier volledig terug in een aparte map, zonder weesrijen',async()=>{
 const r=await runRestoreProof();
 assert.deepEqual(r.before.counts,{punchsite_builds:1,punchsite_versions:2,punchsite_corrections:1,activities:2});
 assert.deepEqual(r.afterIncident.counts,{punchsite_builds:0,punchsite_versions:0,punchsite_corrections:0,activities:0});
 assert.equal(r.identical,true);
 assert.equal(r.integrity.orphans,0);
 assert.ok(r.integrity.foreignKeys>0);
 // Bekend gat, vastgelegd in D-aanbod-zekerheid.md: de logische back-up mist de PunchSite-tabellen.
 assert.ok(r.logicalBackup.missing.includes('punchsite_builds'));
});
