import { NextResponse } from "next/server";
import { db } from "@/db";
import { resistanceData, clinicalCases, mortalityForecasts } from "@/db/schema";
import { eq, and, avg, count, sql } from "drizzle-orm";

export async function GET() {
  // Global resistance stats
  const avgResistance = await db
    .select({ avg: avg(resistanceData.resistancePercent) })
    .from(resistanceData)
    .where(eq(resistanceData.region, "Global"));

  // Rising trends count
  const risingCount = await db
    .select({ count: count() })
    .from(resistanceData)
    .where(eq(resistanceData.trend, "rising"));

  // Total data points
  const totalDataPoints = await db
    .select({ count: count() })
    .from(resistanceData);

  // Cases analyzed
  const casesAnalyzed = await db.select({ count: count() }).from(clinicalCases);

  // XDR cases
  const xdrCases = await db
    .select({ count: count() })
    .from(clinicalCases)
    .where(eq(clinicalCases.flaggedAsXDR, true));

  // 2050 global mortality projection
  const forecast2050 = await db
    .select()
    .from(mortalityForecasts)
    .where(
      and(
        eq(mortalityForecasts.year, 2050),
        eq(mortalityForecasts.region, "Global"),
        eq(mortalityForecasts.scenario, "baseline")
      )
    );

  // Highest resistance entry
  const highestResistance = await db
    .select()
    .from(resistanceData)
    .orderBy(sql`${resistanceData.resistancePercent} DESC`)
    .limit(1);

  return NextResponse.json({
    globalAvgResistance: Math.round(Number(avgResistance[0]?.avg ?? 0) * 10) / 10,
    risingTrendsCount: risingCount[0]?.count ?? 0,
    totalDataPoints: totalDataPoints[0]?.count ?? 0,
    casesAnalyzed: casesAnalyzed[0]?.count ?? 0,
    xdrCases: xdrCases[0]?.count ?? 0,
    projected2050Deaths: forecast2050[0]?.directDeaths ?? 1910000,
    projected2050Associated: forecast2050[0]?.associatedDeaths ?? 7900000,
    highestResistance: highestResistance[0] ?? null,
    // Real-time AMR death clock: 1.14M deaths/year = ~2.17 deaths/minute (2023 baseline)
    deathsPerMinute: 2.17,
    deathsPerYear2023: 1140000,
  });
}
