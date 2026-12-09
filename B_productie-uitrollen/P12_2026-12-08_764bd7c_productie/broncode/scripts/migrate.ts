import { getAuth } from "../src/lib/auth";
import { closeDatabase } from "../src/lib/db";
await getAuth();console.log("Database en authenticatiemigraties toegepast. De bedrijfsstructuur is geïnitialiseerd.");await closeDatabase();
