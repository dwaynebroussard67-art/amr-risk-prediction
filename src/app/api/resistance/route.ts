import { NextResponse } from "next/server";
import { db } from "@/db";
import { resistanceData } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const pathogenCode = searchParams.get("pathogen");
  const region = searchParams.get("region");

  let query = db.select().from(resistanceData);

  if (pathogenCode && region) {
    const data = await db
      .select()
      .from(resistanceData)
      .where(and(eq(resistanceData.pathogenCode, pathogenCode), eq(resistanceData.region, region)));
    return NextResponse.json(data);
  } else if (pathogenCode) {
    const data = await db
      .select()
      .from(resistanceData)
      .where(eq(resistanceData.pathogenCode, pathogenCode));
    return NextResponse.json(data);
  }

  const data = await query;
  return NextResponse.json(data);
}
