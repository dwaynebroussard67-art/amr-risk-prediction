import { NextResponse } from "next/server";
import { db } from "@/db";
import { pathogens } from "@/db/schema";

export async function GET() {
  const data = await db.select().from(pathogens).orderBy(pathogens.whoThreatLevel);
  return NextResponse.json(data);
}
