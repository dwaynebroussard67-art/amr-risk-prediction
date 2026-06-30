import { NextResponse } from "next/server";
import { db } from "@/db";
import { resistanceGenes } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  const data = await db
    .select()
    .from(resistanceGenes)
    .orderBy(desc(resistanceGenes.prevalenceGlobal));
  return NextResponse.json(data);
}
