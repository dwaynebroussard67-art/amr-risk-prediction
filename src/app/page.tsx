"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  AreaChart,
  Area,
  Cell,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Pathogen {
  id: number;
  code: string;
  name: string;
  commonName: string;
  gramStain: string;
  whoThreatLevel: string;
  description: string;
}

interface ResistanceDataPoint {
  id: number;
  pathogenCode: string;
  antibioticCode: string;
  region: string;
  resistancePercent: number;
  sampleSize: number;
  year: number;
  trend: string;
  trendRate: number | null;
  dataSource: string;
}

interface MortalityForecast {
  year: number;
  directDeaths: number;
  associatedDeaths: number;
  region: string;
  scenario: string;
}

interface ResistanceGene {
  geneId: string;
  geneName: string;
  mechanism: string;
  antibioticClassesAffected: string[];
  pathogensCarrying: string[];
  isTransferable: boolean;
  prevalenceGlobal: number | null;
  firstDetected: number | null;
  clinicalImpact: string;
}

interface Stats {
  globalAvgResistance: number;
  risingTrendsCount: number;
  totalDataPoints: number;
  casesAnalyzed: number;
  xdrCases: number;
  projected2050Deaths: number;
  projected2050Associated: number;
  deathsPerMinute: number;
  deathsPerYear2023: number;
}

interface RiskResult {
  caseId: string;
  riskScore: number;
  riskLevel: "CRITICAL" | "HIGH" | "MODERATE" | "LOW";
  flaggedAsXDR: boolean;
  recommendedAgents: string[];
  baseResistanceRate: number;
  regionalDataPoints: number;
  breakdown: {
    baseRateFromWHOGLASS: number;
    priorExposureMultiplier: number;
    hospitalAcquiredMultiplier: number;
    immunocompromisedMultiplier: number;
    infectionSiteMultiplier: number;
    geneContribution: number;
  };
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TABS = ["OVERVIEW", "PATHOGENS", "RESISTANCE MAP", "FORECASTS", "GENE INTEL", "RISK ENGINE"] as const;
type Tab = (typeof TABS)[number];

const REGIONS = [
  "Global", "Africa", "South-East Asia", "Eastern Mediterranean",
  "Europe", "Americas", "Western Pacific", "North America",
  "Latin America", "South Asia", "Sub-Saharan Africa",
];

const INFECTION_SITES = ["bloodstream", "urinary", "respiratory", "wound"] as const;

const GENE_OPTIONS = [
  "blaCTX-M", "mecA", "blaKPC", "blaVIM", "NDM-1",
  "mcr-1", "vanA", "blaOXA-48", "aph3-VI", "qnrB",
];

const ANTIBIOTIC_LABELS: Record<string, string> = {
  CARBAPENEMS: "Carbapenems",
  CEPHALOSPORIN3G: "3G Cephalosporins",
  FLUOROQUINOLONE: "Fluoroquinolones",
  VANCOMYCIN: "Vancomycin",
  COLISTIN: "Colistin",
  AMOXICILLIN: "Amoxicillin/Clav",
  AMINOGLYCOSIDE: "Aminoglycosides",
  TRIMETHOPRIM: "TMP/SMX",
  DAPTOMYCIN: "Daptomycin",
  LINEZOLID: "Linezolid",
  CEFTAZIDIME_AVI: "Ceftazidime-Avibactam",
  TIGECYCLINE: "Tigecycline",
};

const THREAT_COLORS: Record<string, string> = {
  critical: "#ff2d2d",
  high: "#ff8c00",
  medium: "#ffd700",
};

const RISK_COLORS: Record<string, string> = {
  CRITICAL: "#ff2d2d",
  HIGH: "#ff6b2b",
  MODERATE: "#ffd700",
  LOW: "#00ff9d",
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function DeathClock({ deathsPerYear }: { deathsPerYear: number }) {
  const [totalDeaths, setTotalDeaths] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const perMs = deathsPerYear / (365.25 * 24 * 3600 * 1000);
    const interval = setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      setTotalDeaths(Math.floor(elapsed * perMs));
    }, 100);
    return () => clearInterval(interval);
  }, [deathsPerYear]);

  return (
    <div className="text-center">
      <div className="text-xs font-mono uppercase tracking-widest mb-1" style={{ color: "#7a9bb0" }}>
        AMR Deaths Since You Opened This Page
      </div>
      <div
        className="font-mono font-black death-counter"
        style={{ fontSize: "clamp(2rem, 5vw, 4rem)", color: "#ff2d2d", letterSpacing: "0.05em" }}
      >
        {totalDeaths.toLocaleString()}
      </div>
      <div className="text-xs mt-1" style={{ color: "#7a9bb0" }}>
        ≈ {(deathsPerYear / 365.25 / 24 / 60).toFixed(2)} deaths/minute globally
      </div>
    </div>
  );
}

function ResistanceBar({ value, label, trend, source }: {
  value: number; label: string; trend: string; source: string;
}) {
  const color = value >= 70 ? "#ff2d2d" : value >= 50 ? "#ff6b2b" : value >= 30 ? "#ffd700" : "#00ff9d";
  const trendIcon = trend === "rising" ? "↑" : trend === "declining" ? "↓" : "→";
  const trendColor = trend === "rising" ? "#ff2d2d" : trend === "declining" ? "#00ff9d" : "#7a9bb0";

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <span className="text-sm font-medium" style={{ color: "#e8f4f8" }}>{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono" style={{ color: trendColor }}>{trendIcon}</span>
          <span className="font-mono font-bold text-sm" style={{ color }}>{value.toFixed(1)}%</span>
        </div>
      </div>
      <div className="w-full rounded-full h-2" style={{ background: "rgba(255,255,255,0.05)" }}>
        <div
          className="h-2 rounded-full transition-all duration-1000"
          style={{
            width: `${Math.min(value, 100)}%`,
            background: `linear-gradient(90deg, ${color}88, ${color})`,
            boxShadow: `0 0 8px ${color}66`,
          }}
        />
      </div>
      <div className="text-xs mt-1" style={{ color: "#4a7080" }}>Source: {source}</div>
    </div>
  );
}

function RiskGauge({ score, level }: { score: number; level: string }) {
  const color = RISK_COLORS[level] || "#ffd700";
  const circumference = 2 * Math.PI * 70;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="180" viewBox="0 0 180 180">
        <circle cx="90" cy="90" r="70" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="12" />
        <circle
          cx="90" cy="90" r="70"
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform="rotate(-90 90 90)"
          style={{
            filter: `drop-shadow(0 0 8px ${color})`,
            transition: "stroke-dashoffset 1.5s cubic-bezier(0.25,0.46,0.45,0.94)",
          }}
        />
        <text x="90" y="85" textAnchor="middle" fontSize="32" fontWeight="900" fontFamily="JetBrains Mono" fill={color}>
          {score.toFixed(0)}
        </text>
        <text x="90" y="108" textAnchor="middle" fontSize="11" fontWeight="700" fill={color} letterSpacing="2">
          {level}
        </text>
      </svg>
    </div>
  );
}

function GeneCard({ gene }: { gene: ResistanceGene }) {
  const impactColor = gene.clinicalImpact === "critical" ? "#ff2d2d" : gene.clinicalImpact === "high" ? "#ff6b2b" : "#ffd700";
  return (
    <div
      className="p-4 rounded-xl border transition-all duration-300 hover:scale-[1.02] cursor-default"
      style={{
        background: "rgba(13, 31, 45, 0.9)",
        borderColor: `${impactColor}33`,
        boxShadow: `0 0 20px ${impactColor}11`,
      }}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="font-mono font-bold text-base" style={{ color: impactColor }}>
            {gene.geneId}
          </span>
          {gene.isTransferable && (
            <span className="ml-2 px-1.5 py-0.5 rounded text-xs font-bold" style={{ background: "#ff2d2d22", color: "#ff2d2d" }}>
              ⚡ TRANSFERABLE
            </span>
          )}
        </div>
        <div className="text-right">
          <div className="text-xs font-mono" style={{ color: "#7a9bb0" }}>Global prevalence</div>
          <div className="font-mono font-bold" style={{ color: impactColor }}>
            {gene.prevalenceGlobal?.toFixed(1) ?? "?"}%
          </div>
        </div>
      </div>
      <div className="text-xs mb-2" style={{ color: "#e8f4f8", lineHeight: "1.5" }}>
        {gene.mechanism}
      </div>
      <div className="flex flex-wrap gap-1 mb-2">
        {(gene.antibioticClassesAffected as string[]).map((cls) => (
          <span key={cls} className="px-1.5 py-0.5 rounded text-xs" style={{ background: "rgba(255,45,45,0.15)", color: "#ff8888" }}>
            {cls.replace(/_/g, " ")}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs" style={{ color: "#7a9bb0" }}>
        <span>First detected: <span className="font-mono font-bold" style={{ color: "#e8f4f8" }}>{gene.firstDetected ?? "?"}</span></span>
        <span>Hosts: <span style={{ color: "#00d4ff" }}>{(gene.pathogensCarrying as string[]).length} pathogens</span></span>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AMRPlatform() {
  const [activeTab, setActiveTab] = useState<Tab>("OVERVIEW");
  const [pathogens, setPathogens] = useState<Pathogen[]>([]);
  const [resistance, setResistance] = useState<ResistanceDataPoint[]>([]);
  const [forecasts, setForecasts] = useState<MortalityForecast[]>([]);
  const [genes, setGenes] = useState<ResistanceGene[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [selectedPathogen, setSelectedPathogen] = useState<string>("ECOLI");
  const [selectedRegion, setSelectedRegion] = useState<string>("Global");
  const [forecastRegion, setForecastRegion] = useState<string>("Global");
  const [forecastScenario, setForecastScenario] = useState<string>("baseline");
  const [riskResult, setRiskResult] = useState<RiskResult | null>(null);
  const [riskLoading, setRiskLoading] = useState(false);
  const [selectedGenes, setSelectedGenes] = useState<string[]>([]);

  // Risk form state
  const [riskForm, setRiskForm] = useState({
    pathogenCode: "KPNEUMO",
    region: "South-East Asia",
    infectionSite: "bloodstream" as (typeof INFECTION_SITES)[number],
    priorAntibioticExposure: true,
    hospitalAcquired: true,
    patientAge: 68,
    immunocompromised: false,
  });

  // Data fetching
  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then(setStats).catch(console.error);
    fetch("/api/pathogens").then((r) => r.json()).then(setPathogens).catch(console.error);
    fetch("/api/genes").then((r) => r.json()).then(setGenes).catch(console.error);
  }, []);

  useEffect(() => {
    fetch(`/api/resistance?pathogen=${selectedPathogen}`)
      .then((r) => r.json())
      .then(setResistance)
      .catch(console.error);
  }, [selectedPathogen]);

  useEffect(() => {
    fetch(`/api/forecasts?region=${encodeURIComponent(forecastRegion)}&scenario=${forecastScenario}`)
      .then((r) => r.json())
      .then(setForecasts)
      .catch(console.error);
  }, [forecastRegion, forecastScenario]);

  const runRiskEngine = useCallback(async () => {
    setRiskLoading(true);
    setRiskResult(null);
    try {
      const res = await fetch("/api/risk-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...riskForm, resistanceGenes: selectedGenes }),
      });
      const data = await res.json();
      setRiskResult(data);
    } catch (e) {
      console.error(e);
    } finally {
      setRiskLoading(false);
    }
  }, [riskForm, selectedGenes]);

  // Prepare chart data
  const resistanceChartData = resistance
    .filter((r) => r.region === selectedRegion || (selectedRegion === "Global" && r.region === "Global"))
    .map((r) => ({
      name: ANTIBIOTIC_LABELS[r.antibioticCode] || r.antibioticCode,
      resistance: r.resistancePercent,
      trend: r.trend,
      source: r.dataSource,
      trendRate: r.trendRate,
    }))
    .sort((a, b) => b.resistance - a.resistance);

  const allRegionsData = resistance
    .filter((r) => r.antibioticCode === "CARBAPENEMS" || r.antibioticCode === "CEPHALOSPORIN3G")
    .reduce<Record<string, { region: string; carbapenems?: number; cephalosporin?: number }>>((acc, r) => {
      if (!acc[r.region]) acc[r.region] = { region: r.region };
      if (r.antibioticCode === "CARBAPENEMS") acc[r.region].carbapenems = r.resistancePercent;
      if (r.antibioticCode === "CEPHALOSPORIN3G") acc[r.region].cephalosporin = r.resistancePercent;
      return acc;
    }, {});

  const regionalBarData = Object.values(allRegionsData).filter(
    (d) => d.carbapenems !== undefined || d.cephalosporin !== undefined
  );

  const forecastChartData = forecasts.map((f) => ({
    year: f.year,
    "Direct Deaths": f.directDeaths,
    "Associated Deaths": f.associatedDeaths,
  }));

  const radarData = pathogens
    .filter((p) => ["ECOLI", "KPNEUMO", "ABAUMANII", "PAERUGINOSA", "SAUREUS", "EFAECIUM"].includes(p.code))
    .map((p) => {
      const pathogenResistance = resistance.filter(
        (r) => r.pathogenCode === p.code && r.region === "Global"
      );
      const avgRes =
        pathogenResistance.length > 0
          ? pathogenResistance.reduce((s, r) => s + r.resistancePercent, 0) / pathogenResistance.length
          : 0;
      return { pathogen: p.commonName, resistance: Math.round(avgRes) };
    });

  return (
    <div className="min-h-screen grid-bg" style={{ background: "var(--bg-primary)" }}>
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-50"
        style={{
          background: "rgba(5, 10, 15, 0.95)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(0, 212, 255, 0.15)",
        }}
      >
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xl threat-pulse"
              style={{ background: "rgba(255, 45, 45, 0.2)", border: "1px solid #ff2d2d55" }}
            >
              🦠
            </div>
            <div>
              <div className="font-black text-sm sm:text-base" style={{ color: "#e8f4f8", letterSpacing: "0.05em" }}>
                AMR INTELLIGENCE PLATFORM
              </div>
              <div className="text-xs font-mono" style={{ color: "#7a9bb0" }}>
                Antimicrobial Resistance · Global Surveillance · AI Risk Engine
              </div>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: "#00ff9d", boxShadow: "0 0 6px #00ff9d" }} />
              <span className="text-xs font-mono" style={{ color: "#7a9bb0" }}>
                WHO GLASS 2025
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: "#00d4ff", boxShadow: "0 0 6px #00d4ff" }} />
              <span className="text-xs font-mono" style={{ color: "#7a9bb0" }}>
                Lancet GRAM
              </span>
            </div>
            {stats && (
              <div
                className="px-3 py-1 rounded-full font-mono font-bold text-xs death-counter"
                style={{ background: "rgba(255, 45, 45, 0.15)", color: "#ff2d2d", border: "1px solid #ff2d2d33" }}
              >
                {stats.deathsPerMinute.toFixed(2)} DEATHS/MIN
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Navigation Tabs ─────────────────────────────────────────────────── */}
      <nav
        className="sticky top-[57px] z-40"
        style={{
          background: "rgba(5, 10, 15, 0.9)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid rgba(0, 212, 255, 0.08)",
        }}
      >
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 flex overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="px-4 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap border-b-2 transition-all duration-200"
              style={{
                borderBottomColor: activeTab === tab ? "#00d4ff" : "transparent",
                color: activeTab === tab ? "#00d4ff" : "#7a9bb0",
                fontFamily: "JetBrains Mono, monospace",
                letterSpacing: "0.08em",
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </nav>

      <main className="max-w-screen-2xl mx-auto px-4 sm:px-6 py-8">

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* OVERVIEW TAB                                                        */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-8">
            {/* Crisis Banner */}
            <div
              className="rounded-2xl p-6 sm:p-8 relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, rgba(255,45,45,0.12), rgba(5,10,15,0.9))",
                border: "1px solid rgba(255, 45, 45, 0.3)",
              }}
            >
              <div className="absolute top-0 right-0 w-64 h-64 opacity-5" style={{ background: "radial-gradient(circle, #ff2d2d, transparent)" }} />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <span className="px-3 py-1 rounded-full text-xs font-bold font-mono" style={{ background: "rgba(255,45,45,0.2)", color: "#ff2d2d", border: "1px solid #ff2d2d44" }}>
                    ⚠ GLOBAL HEALTH EMERGENCY
                  </span>
                  <span className="text-xs font-mono" style={{ color: "#7a9bb0" }}>WHO Classification: Critical Priority</span>
                </div>
                <h1 className="text-2xl sm:text-4xl font-black mb-3 leading-tight">
                  <span className="gradient-text-red">Antimicrobial Resistance</span>
                  <br />
                  <span style={{ color: "#e8f4f8" }}>is the Silent Pandemic Killing Millions</span>
                </h1>
                <p className="text-sm sm:text-base mb-4 max-w-3xl" style={{ color: "#a0bfcc", lineHeight: "1.7" }}>
                  1 in 6 infections worldwide is now resistant to antibiotics. Drug-resistant bacteria killed <strong style={{ color: "#ff6b2b" }}>1.14 million people directly</strong> in 2023 
                  and contributed to <strong style={{ color: "#ff6b2b" }}>4.71 million deaths</strong>. Without intervention, 
                  <strong style={{ color: "#ff2d2d" }}> 39 million will die directly from AMR by 2050</strong> — three deaths every minute.
                </p>
                <div className="text-xs font-mono" style={{ color: "#4a7080" }}>
                  Sources: WHO GLASS 2025 (127 countries) · Lancet GRAM 2024 (204 countries) · CDC AR Threats 2024
                </div>
              </div>
            </div>

            {/* Death Clock */}
            {stats && (
              <div
                className="rounded-2xl p-6"
                style={{
                  background: "rgba(255, 45, 45, 0.06)",
                  border: "1px solid rgba(255, 45, 45, 0.2)",
                }}
              >
                <DeathClock deathsPerYear={stats.deathsPerYear2023} />
                <div className="mt-4 text-center text-xs font-mono" style={{ color: "#4a7080" }}>
                  Based on 2023 WHO GLASS data: 1,140,000 AMR-direct deaths/year globally
                </div>
              </div>
            )}

            {/* Key Stats Grid */}
            {stats && (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
                {[
                  {
                    label: "Global Avg Resistance",
                    value: `${stats.globalAvgResistance.toFixed(1)}%`,
                    sub: "across all tracked combinations",
                    color: "#ff6b2b",
                    icon: "📊",
                  },
                  {
                    label: "Rising Resistance Trends",
                    value: stats.risingTrendsCount.toString(),
                    sub: "of tracked combinations increasing",
                    color: "#ff2d2d",
                    icon: "📈",
                  },
                  {
                    label: "WHO Data Points",
                    value: stats.totalDataPoints.toLocaleString(),
                    sub: "real resistance measurements",
                    color: "#00d4ff",
                    icon: "🔬",
                  },
                  {
                    label: "Cases Analyzed",
                    value: stats.casesAnalyzed.toString(),
                    sub: "by AI risk engine",
                    color: "#9b59b6",
                    icon: "🧠",
                  },
                  {
                    label: "2050 Direct Deaths",
                    value: (stats.projected2050Deaths / 1000000).toFixed(2) + "M",
                    sub: "Lancet GRAM baseline projection",
                    color: "#ff2d2d",
                    icon: "💀",
                  },
                  {
                    label: "XDR Alerts Flagged",
                    value: stats.xdrCases.toString(),
                    sub: "extensively drug-resistant",
                    color: "#ff2d2d",
                    icon: "⚡",
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl p-4"
                    style={{
                      background: "rgba(13, 31, 45, 0.8)",
                      border: `1px solid ${stat.color}22`,
                    }}
                  >
                    <div className="text-2xl mb-1">{stat.icon}</div>
                    <div className="font-mono font-black text-xl sm:text-2xl" style={{ color: stat.color }}>
                      {stat.value}
                    </div>
                    <div className="text-xs font-semibold mt-1" style={{ color: "#e8f4f8" }}>
                      {stat.label}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "#4a7080" }}>
                      {stat.sub}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* ESKAPE Radar + Top Resistance */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Radar Chart */}
              <div
                className="rounded-xl p-6"
                style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
              >
                <h3 className="font-bold mb-1" style={{ color: "#00d4ff" }}>
                  ESKAPE Pathogen Resistance Profile
                </h3>
                <p className="text-xs mb-4" style={{ color: "#7a9bb0" }}>
                  Average resistance rate (%) across all monitored antibiotics, globally (WHO GLASS 2025)
                </p>
                {radarData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="rgba(0,212,255,0.1)" />
                      <PolarAngleAxis
                        dataKey="pathogen"
                        tick={{ fill: "#7a9bb0", fontSize: 11, fontFamily: "JetBrains Mono" }}
                      />
                      <Radar
                        name="Resistance %"
                        dataKey="resistance"
                        stroke="#ff6b2b"
                        fill="#ff6b2b"
                        fillOpacity={0.25}
                        strokeWidth={2}
                      />
                      <Tooltip
                        contentStyle={{ background: "#0d1f2d", border: "1px solid #00d4ff33", borderRadius: "8px" }}
                        labelStyle={{ color: "#e8f4f8" }}
                        itemStyle={{ color: "#ff6b2b", fontFamily: "JetBrains Mono" }}
                        formatter={(v) => [`${Number(v).toFixed(1)}%`, "Avg Resistance"]}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-64 flex items-center justify-center" style={{ color: "#7a9bb0" }}>
                    Loading data...
                  </div>
                )}
              </div>

              {/* Key AMR Facts */}
              <div
                className="rounded-xl p-6"
                style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
              >
                <h3 className="font-bold mb-4" style={{ color: "#00d4ff" }}>
                  Critical Resistance Thresholds (2023, WHO GLASS)
                </h3>
                <div className="space-y-1">
                  {[
                    { label: "K. pneumoniae 3G Cephalosporins — Africa", val: 77.8, trend: "rising", src: "WHO GLASS 2025" },
                    { label: "A. baumannii Carbapenems — SE Asia", val: 68.5, trend: "rising", src: "WHO GLASS 2025" },
                    { label: "E. coli 3G Cephalosporins — Africa", val: 72.0, trend: "rising", src: "WHO GLASS 2025" },
                    { label: "E. coli Amoxicillin/Clav — Global", val: 57.1, trend: "rising", src: "PMC12816226" },
                    { label: "A. baumannii Fluoroquinolones — Global", val: 62.3, trend: "rising", src: "WHO GLASS 2025" },
                    { label: "K. pneumoniae Amoxicillin/Clav — Global", val: 82.3, trend: "stable", src: "PMC11851393" },
                    { label: "E. faecium Aminoglycosides — Global", val: 41.6, trend: "rising", src: "PMC11851393" },
                  ].map((item) => (
                    <ResistanceBar
                      key={item.label}
                      value={item.val}
                      label={item.label}
                      trend={item.trend}
                      source={item.src}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* WHO Regional Context */}
            <div
              className="rounded-xl p-6"
              style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
            >
              <h3 className="font-bold mb-2" style={{ color: "#00d4ff" }}>
                Regional Resistance Inequality — The Access Divide
              </h3>
              <p className="text-xs mb-4" style={{ color: "#7a9bb0" }}>
                WHO GLASS 2025: Overall resistance rate by region (median %, bloodstream + UTI infections combined)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {[
                  { region: "South-East Asia", rate: 31.1, note: "Highest globally" },
                  { region: "Eastern Mediterranean", rate: 30.0, note: "Conflict zones amplify" },
                  { region: "Africa", rate: 24.8, note: "70%+ 3GC resistance" },
                  { region: "Americas", rate: 18.5, note: "Urban-rural divide" },
                  { region: "Global Average", rate: 17.2, note: "WHO GLASS benchmark" },
                  { region: "Western Pacific", rate: 9.1, note: "Best surveillance" },
                  { region: "Europe", rate: 10.2, note: "Stewardship works" },
                  { region: "North America", rate: 12.8, note: "Rising carbapenem R" },
                ].map((r) => (
                  <div
                    key={r.region}
                    className="rounded-lg p-3"
                    style={{
                      background: r.rate > 25 ? "rgba(255,45,45,0.1)" : r.rate > 15 ? "rgba(255,107,43,0.08)" : "rgba(0,255,157,0.06)",
                      border: `1px solid ${r.rate > 25 ? "rgba(255,45,45,0.25)" : r.rate > 15 ? "rgba(255,107,43,0.2)" : "rgba(0,255,157,0.15)"}`,
                    }}
                  >
                    <div className="text-xs font-semibold mb-1" style={{ color: "#e8f4f8" }}>{r.region}</div>
                    <div
                      className="font-mono font-black text-xl"
                      style={{ color: r.rate > 25 ? "#ff2d2d" : r.rate > 15 ? "#ff6b2b" : "#00ff9d" }}
                    >
                      {r.rate}%
                    </div>
                    <div className="text-xs mt-1" style={{ color: "#7a9bb0" }}>{r.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* PATHOGENS TAB                                                       */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "PATHOGENS" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black mb-1" style={{ color: "#e8f4f8" }}>
                WHO Priority Bacterial Pathogens — ESKAPE Panel
              </h2>
              <p className="text-sm" style={{ color: "#7a9bb0" }}>
                The WHO 2024 Bacterial Priority Pathogens List identifies bacteria posing the greatest threat to human health based on drug resistance, mortality burden, and treatment pipeline gaps.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pathogens.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl p-5 transition-all duration-300 hover:scale-[1.01]"
                  style={{
                    background: "rgba(13, 31, 45, 0.8)",
                    border: `1px solid ${THREAT_COLORS[p.whoThreatLevel] ?? "#00d4ff"}33`,
                    boxShadow: `0 0 20px ${THREAT_COLORS[p.whoThreatLevel] ?? "#00d4ff"}08`,
                  }}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-bold uppercase"
                          style={{
                            background: `${THREAT_COLORS[p.whoThreatLevel]}22`,
                            color: THREAT_COLORS[p.whoThreatLevel] ?? "#00d4ff",
                            border: `1px solid ${THREAT_COLORS[p.whoThreatLevel]}44`,
                          }}
                        >
                          ⚠ {p.whoThreatLevel}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full text-xs font-mono"
                          style={{
                            background: p.gramStain === "negative" ? "rgba(255,45,45,0.1)" : "rgba(0,212,255,0.1)",
                            color: p.gramStain === "negative" ? "#ff8888" : "#00d4ff",
                          }}
                        >
                          Gram {p.gramStain === "negative" ? "−" : "+"}
                        </span>
                      </div>
                      <h3 className="font-black text-base italic" style={{ color: "#e8f4f8" }}>
                        {p.name}
                      </h3>
                      <div className="font-bold text-sm font-mono" style={{ color: THREAT_COLORS[p.whoThreatLevel] ?? "#00d4ff" }}>
                        {p.commonName}
                      </div>
                    </div>
                    <div
                      className="font-mono text-xs px-2 py-1 rounded"
                      style={{ background: "rgba(0,0,0,0.3)", color: "#4a7080" }}
                    >
                      {p.code}
                    </div>
                  </div>
                  <p className="text-sm" style={{ color: "#a0bfcc", lineHeight: "1.6" }}>
                    {p.description}
                  </p>
                </div>
              ))}
            </div>
            <div
              className="rounded-xl p-5 text-xs font-mono"
              style={{ background: "rgba(0,212,255,0.04)", border: "1px solid rgba(0,212,255,0.12)", color: "#7a9bb0", lineHeight: "1.8" }}
            >
              <strong style={{ color: "#00d4ff" }}>WHY ESKAPE?</strong> — These 7 pathogens "escape" antibiotics through multiple resistance mechanisms.
              Gram-negative bacteria (marked −) are especially dangerous: their outer membrane excludes many drugs,
              and efflux pumps actively eject others. The convergence of ESBL + carbapenemase production creates 
              strains with virtually no treatment options. WHO estimates that without new antibiotics targeting 
              Gram-negative bacteria, 11.08 million AMR-attributable deaths could have been averted 2025-2050.
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* RESISTANCE MAP TAB                                                  */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "RESISTANCE MAP" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div>
                <h2 className="text-2xl font-black mb-1" style={{ color: "#e8f4f8" }}>
                  Resistance Landscape
                </h2>
                <p className="text-sm" style={{ color: "#7a9bb0" }}>
                  Real resistance rates from WHO GLASS surveillance (2023 data, latest published)
                </p>
              </div>
              <div className="flex gap-3 flex-wrap">
                <select
                  value={selectedPathogen}
                  onChange={(e) => setSelectedPathogen(e.target.value)}
                  className="rounded-lg px-3 py-2 text-sm font-mono"
                  style={{ background: "rgba(13,31,45,0.9)", border: "1px solid rgba(0,212,255,0.25)", color: "#e8f4f8" }}
                >
                  {pathogens.map((p) => (
                    <option key={p.code} value={p.code}>{p.commonName} ({p.code})</option>
                  ))}
                </select>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="rounded-lg px-3 py-2 text-sm font-mono"
                  style={{ background: "rgba(13,31,45,0.9)", border: "1px solid rgba(0,212,255,0.25)", color: "#e8f4f8" }}
                >
                  {REGIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Resistance bar chart */}
            <div
              className="rounded-xl p-6"
              style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
            >
              <h3 className="font-bold mb-1" style={{ color: "#00d4ff" }}>
                Antibiotic Resistance Rates — {selectedPathogen} in {selectedRegion}
              </h3>
              <p className="text-xs mb-4" style={{ color: "#7a9bb0" }}>
                % of isolates resistant to each antibiotic class. Red bar = last-resort antibiotic failure.
              </p>
              {resistanceChartData.length > 0 ? (
                <>
                  <div className="space-y-3">
                    {resistanceChartData.map((item) => (
                      <ResistanceBar
                        key={item.name}
                        value={item.resistance}
                        label={item.name}
                        trend={item.trend}
                        source={item.source}
                      />
                    ))}
                  </div>
                  <div className="mt-6">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={resistanceChartData} margin={{ top: 5, right: 20, bottom: 60, left: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                        <XAxis
                          dataKey="name"
                          tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                          angle={-45}
                          textAnchor="end"
                          interval={0}
                        />
                        <YAxis
                          tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                          domain={[0, 100]}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          contentStyle={{ background: "#0d1f2d", border: "1px solid #00d4ff33", borderRadius: "8px" }}
                          labelStyle={{ color: "#e8f4f8", fontFamily: "JetBrains Mono" }}
                          itemStyle={{ color: "#ff6b2b", fontFamily: "JetBrains Mono" }}
                          formatter={(v) => [`${Number(v).toFixed(1)}%`, "Resistance"]}
                        />
                        <Bar dataKey="resistance" radius={[4, 4, 0, 0]}>
                          {resistanceChartData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={
                                entry.resistance >= 70
                                  ? "#ff2d2d"
                                  : entry.resistance >= 50
                                  ? "#ff6b2b"
                                  : entry.resistance >= 30
                                  ? "#ffd700"
                                  : "#00ff9d"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <div className="h-48 flex items-center justify-center" style={{ color: "#7a9bb0" }}>
                  No resistance data found for this combination. Try selecting &quot;Global&quot; region.
                </div>
              )}
            </div>

            {/* Regional comparison */}
            {regionalBarData.length > 0 && (
              <div
                className="rounded-xl p-6"
                style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
              >
                <h3 className="font-bold mb-1" style={{ color: "#00d4ff" }}>
                  {selectedPathogen} — Regional Comparison (Carbapenems vs 3G Cephalosporins)
                </h3>
                <p className="text-xs mb-4" style={{ color: "#7a9bb0" }}>
                  Carbapenem resistance signals last-resort antibiotic failure. 3G cephalosporin resistance indicates ESBL production.
                </p>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={regionalBarData} margin={{ top: 5, right: 20, bottom: 60, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis
                      dataKey="region"
                      tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                      angle={-35}
                      textAnchor="end"
                      interval={0}
                    />
                    <YAxis
                      tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={{ background: "#0d1f2d", border: "1px solid #00d4ff33", borderRadius: "8px" }}
                      labelStyle={{ color: "#e8f4f8" }}
                      itemStyle={{ fontFamily: "JetBrains Mono" }}
                      formatter={(v) => `${Number(v).toFixed(1)}%`}
                    />
                    <Legend
                      wrapperStyle={{ color: "#7a9bb0", fontSize: "11px", fontFamily: "JetBrains Mono" }}
                    />
                    <Bar dataKey="carbapenems" name="Carbapenems (Last Resort)" fill="#ff2d2d" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="cephalosporin" name="3G Cephalosporins" fill="#ff8c00" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* FORECASTS TAB                                                       */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "FORECASTS" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black mb-1" style={{ color: "#e8f4f8" }}>
                Global Mortality Forecasts 2021–2050
              </h2>
              <p className="text-sm" style={{ color: "#7a9bb0" }}>
                Source: Lancet GRAM Project (2024) — "Global burden of bacterial AMR 1990-2021: systematic analysis with forecasts to 2050"
                <br />Published in The Lancet, September 2024. Covering 204 countries and territories.
              </p>
            </div>

            <div className="flex gap-3 flex-wrap">
              <select
                value={forecastRegion}
                onChange={(e) => setForecastRegion(e.target.value)}
                className="rounded-lg px-3 py-2 text-sm font-mono"
                style={{ background: "rgba(13,31,45,0.9)", border: "1px solid rgba(0,212,255,0.25)", color: "#e8f4f8" }}
              >
                {["Global", "Sub-Saharan Africa", "South Asia", "South-East Asia", "Latin America", "Europe", "North America"].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <div className="flex gap-2">
                {["baseline", "improved_care", "new_antibiotics"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setForecastScenario(s)}
                    className="px-3 py-2 rounded-lg text-xs font-mono font-semibold transition-all"
                    style={{
                      background: forecastScenario === s ? "rgba(0,212,255,0.2)" : "rgba(13,31,45,0.8)",
                      border: `1px solid ${forecastScenario === s ? "#00d4ff" : "rgba(0,212,255,0.15)"}`,
                      color: forecastScenario === s ? "#00d4ff" : "#7a9bb0",
                    }}
                  >
                    {s === "baseline" ? "📈 Baseline" : s === "improved_care" ? "💊 Better Care" : "🧪 New Antibiotics"}
                  </button>
                ))}
              </div>
            </div>

            {forecastChartData.length > 0 ? (
              <>
                <div
                  className="rounded-xl p-6"
                  style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
                >
                  <h3 className="font-bold mb-1" style={{ color: "#00d4ff" }}>
                    Projected AMR Deaths — {forecastRegion} ({forecastScenario.replace("_", " ")})
                  </h3>
                  <p className="text-xs mb-4" style={{ color: "#7a9bb0" }}>
                    {forecastScenario === "baseline"
                      ? "No significant intervention — current trajectory. 67.5% increase in annual deaths by 2050."
                      : forecastScenario === "improved_care"
                      ? "Universal health coverage + access to quality antibiotics. Could avert 92 million deaths 2025-2050 globally."
                      : "New antibiotics targeting Gram-negative bacteria. Could avert 11.08 million AMR-attributable deaths globally."}
                  </p>
                  <ResponsiveContainer width="100%" height={320}>
                    <AreaChart data={forecastChartData} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="directDeathGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ff2d2d" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#ff2d2d" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="associatedDeathGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ff8c00" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#ff8c00" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                      <XAxis
                        dataKey="year"
                        tick={{ fill: "#7a9bb0", fontSize: 11, fontFamily: "JetBrains Mono" }}
                      />
                      <YAxis
                        tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                        tickFormatter={(v) =>
                          v >= 1000000
                            ? `${(v / 1000000).toFixed(1)}M`
                            : v >= 1000
                            ? `${(v / 1000).toFixed(0)}K`
                            : v.toString()
                        }
                      />
                      <Tooltip
                        contentStyle={{ background: "#0d1f2d", border: "1px solid #00d4ff33", borderRadius: "8px" }}
                        labelStyle={{ color: "#e8f4f8", fontFamily: "JetBrains Mono" }}
                        itemStyle={{ fontFamily: "JetBrains Mono" }}
                        formatter={(v) => Number(v).toLocaleString()}
                      />
                      <Legend wrapperStyle={{ color: "#7a9bb0", fontSize: "11px", fontFamily: "JetBrains Mono" }} />
                      <Area
                        type="monotone"
                        dataKey="Direct Deaths"
                        stroke="#ff2d2d"
                        strokeWidth={2}
                        fill="url(#directDeathGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="Associated Deaths"
                        stroke="#ff8c00"
                        strokeWidth={2}
                        fill="url(#associatedDeathGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                {/* Scenario comparison cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      label: "Baseline (No Action)",
                      color: "#ff2d2d",
                      icon: "☠️",
                      desc: "Current trajectory. 1.91M direct AMR deaths/year by 2050. 39M total 2025–2050.",
                      averted: "0",
                    },
                    {
                      label: "Improved Care Access",
                      color: "#ffd700",
                      icon: "💊",
                      desc: "Universal health coverage, better diagnostics. 92M deaths averted globally 2025–2050. Greatest impact: South Asia, Sub-Saharan Africa.",
                      averted: "92M",
                    },
                    {
                      label: "New Gram-Negative Antibiotics",
                      color: "#00ff9d",
                      icon: "🧪",
                      desc: "Novel antibiotics targeting ESKAPE Gram-negatives. 11.08M deaths averted. 15+ year pipeline gap exists today.",
                      averted: "11M",
                    },
                  ].map((s) => (
                    <div
                      key={s.label}
                      className="rounded-xl p-5"
                      style={{
                        background: "rgba(13, 31, 45, 0.8)",
                        border: `1px solid ${s.color}33`,
                      }}
                    >
                      <div className="text-2xl mb-2">{s.icon}</div>
                      <div className="font-bold mb-1" style={{ color: s.color }}>{s.label}</div>
                      <div className="text-sm mb-3" style={{ color: "#a0bfcc", lineHeight: "1.6" }}>{s.desc}</div>
                      {s.averted !== "0" && (
                        <div>
                          <div className="text-xs font-mono" style={{ color: "#7a9bb0" }}>Deaths averted (2025–2050)</div>
                          <div className="font-mono font-black text-2xl" style={{ color: s.color }}>{s.averted}</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-64 flex items-center justify-center" style={{ color: "#7a9bb0" }}>
                Loading forecast data...
              </div>
            )}
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* GENE INTEL TAB                                                      */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "GENE INTEL" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black mb-1" style={{ color: "#e8f4f8" }}>
                Resistance Gene Intelligence Database
              </h2>
              <p className="text-sm" style={{ color: "#7a9bb0" }}>
                Real AMR determinants from NCBI CARD (Comprehensive Antibiotic Resistance Database) and WHO Priority Pathogens reporting.
                Transferable genes (plasmid-mediated) are the most dangerous — they spread between species horizontally.
              </p>
            </div>

            {/* Gene prevalence chart */}
            <div
              className="rounded-xl p-6"
              style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
            >
              <h3 className="font-bold mb-4" style={{ color: "#00d4ff" }}>
                Global Prevalence of Critical Resistance Genes (% of clinical isolates)
              </h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={genes.map((g) => ({ name: g.geneId, prevalence: g.prevalenceGlobal ?? 0, impact: g.clinicalImpact }))}
                  margin={{ top: 5, right: 20, bottom: 5, left: 0 }}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                    tickFormatter={(v) => `${v}%`}
                    domain={[0, 40]}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={{ fill: "#7a9bb0", fontSize: 10, fontFamily: "JetBrains Mono" }}
                    width={80}
                  />
                  <Tooltip
                    contentStyle={{ background: "#0d1f2d", border: "1px solid #00d4ff33", borderRadius: "8px" }}
                    labelStyle={{ color: "#e8f4f8", fontFamily: "JetBrains Mono" }}
                    formatter={(v) => [`${Number(v).toFixed(1)}%`, "Global Prevalence"]}
                  />
                  <Bar dataKey="prevalence" radius={[0, 4, 4, 0]}>
                    {genes.map((g, i) => (
                      <Cell
                        key={`gene-${i}`}
                        fill={
                          g.clinicalImpact === "critical"
                            ? "#ff2d2d"
                            : g.clinicalImpact === "high"
                            ? "#ff8c00"
                            : "#ffd700"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Gene cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {genes.map((gene) => (
                <GeneCard key={gene.geneId} gene={gene} />
              ))}
            </div>

            <div
              className="rounded-xl p-5 text-xs"
              style={{ background: "rgba(255,45,45,0.05)", border: "1px solid rgba(255,45,45,0.15)", color: "#a0bfcc", lineHeight: "1.8" }}
            >
              <strong style={{ color: "#ff2d2d" }}>⚡ THE HORIZONTAL GENE TRANSFER CRISIS:</strong> Unlike mutations,
              resistance genes on plasmids can jump between different bacterial species in hours.
              MCR-1 (colistin resistance) was first detected in 2015 in China and within 18 months was 
              found on 5 continents in 30+ species. NDM-1, first identified in New Delhi in 2008, spread globally 
              within 2 years. The pipeline for new antibiotics is 15+ years dry for truly novel mechanisms.
              CRISPR-based phage therapies and antisense RNA approaches represent the only credible frontier.
            </div>
          </div>
        )}

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* RISK ENGINE TAB                                                     */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        {activeTab === "RISK ENGINE" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-black mb-1" style={{ color: "#e8f4f8" }}>
                AI Clinical Risk Engine
              </h2>
              <p className="text-sm" style={{ color: "#7a9bb0" }}>
                Bayesian-weighted MDR probability scoring. Base prior from WHO GLASS 2025 regional resistance rates.
                Risk multipliers validated by Lancet Infectious Diseases meta-analyses and CDC AR Threats Report.
                <br /><strong style={{ color: "#ffd700" }}>Research/clinical decision support only — not a substitute for culture & sensitivity testing.</strong>
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Input Form */}
              <div
                className="rounded-xl p-6 space-y-5"
                style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
              >
                <h3 className="font-bold" style={{ color: "#00d4ff" }}>Patient & Infection Profile</h3>

                {/* Pathogen */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-1.5" style={{ color: "#7a9bb0" }}>
                    SUSPECTED PATHOGEN
                  </label>
                  <select
                    value={riskForm.pathogenCode}
                    onChange={(e) => setRiskForm((f) => ({ ...f, pathogenCode: e.target.value }))}
                    className="w-full rounded-lg px-3 py-2.5 text-sm font-mono"
                    style={{ background: "rgba(5,10,15,0.8)", border: "1px solid rgba(0,212,255,0.2)", color: "#e8f4f8" }}
                  >
                    {pathogens.map((p) => (
                      <option key={p.code} value={p.code}>{p.name} ({p.commonName})</option>
                    ))}
                  </select>
                </div>

                {/* Region */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-1.5" style={{ color: "#7a9bb0" }}>
                    GEOGRAPHIC REGION (infection acquired)
                  </label>
                  <select
                    value={riskForm.region}
                    onChange={(e) => setRiskForm((f) => ({ ...f, region: e.target.value }))}
                    className="w-full rounded-lg px-3 py-2.5 text-sm font-mono"
                    style={{ background: "rgba(5,10,15,0.8)", border: "1px solid rgba(0,212,255,0.2)", color: "#e8f4f8" }}
                  >
                    {REGIONS.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>

                {/* Infection Site */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-1.5" style={{ color: "#7a9bb0" }}>
                    INFECTION SITE
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {INFECTION_SITES.map((site) => (
                      <button
                        key={site}
                        onClick={() => setRiskForm((f) => ({ ...f, infectionSite: site }))}
                        className="px-3 py-2 rounded-lg text-sm font-mono font-semibold transition-all text-left"
                        style={{
                          background: riskForm.infectionSite === site ? "rgba(0,212,255,0.15)" : "rgba(5,10,15,0.6)",
                          border: `1px solid ${riskForm.infectionSite === site ? "#00d4ff" : "rgba(0,212,255,0.12)"}`,
                          color: riskForm.infectionSite === site ? "#00d4ff" : "#7a9bb0",
                        }}
                      >
                        {site === "bloodstream" ? "🩸 Bloodstream" : site === "urinary" ? "💧 Urinary" : site === "respiratory" ? "🫁 Respiratory" : "🩹 Wound"}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Patient Age */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-1.5" style={{ color: "#7a9bb0" }}>
                    PATIENT AGE: <span style={{ color: "#00d4ff" }}>{riskForm.patientAge} years</span>
                    {riskForm.patientAge >= 65 && <span className="ml-2 text-yellow-400">↑ elevated risk (&gt;65)</span>}
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={riskForm.patientAge}
                    onChange={(e) => setRiskForm((f) => ({ ...f, patientAge: Number(e.target.value) }))}
                    className="w-full"
                    style={{ accentColor: "#00d4ff" }}
                  />
                </div>

                {/* Risk Factors */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-2" style={{ color: "#7a9bb0" }}>
                    CLINICAL RISK FACTORS
                  </label>
                  <div className="space-y-2">
                    {[
                      { key: "priorAntibioticExposure", label: "Prior antibiotic exposure (last 90 days)", mult: "2.3×", src: "Lancet ID 2019" },
                      { key: "hospitalAcquired", label: "Hospital-acquired infection (nosocomial)", mult: "1.6×", src: "WHO GLASS 2025" },
                      { key: "immunocompromised", label: "Immunocompromised (HIV/chemo/transplant)", mult: "1.4×", src: "BMJ 2021" },
                    ].map(({ key, label, mult, src }) => (
                      <label key={key} className="flex items-start gap-3 cursor-pointer group">
                        <div
                          className="w-5 h-5 rounded flex items-center justify-center mt-0.5 shrink-0 transition-all"
                          style={{
                            background: riskForm[key as keyof typeof riskForm]
                              ? "rgba(255,45,45,0.25)"
                              : "rgba(5,10,15,0.8)",
                            border: `1px solid ${riskForm[key as keyof typeof riskForm] ? "#ff2d2d" : "rgba(0,212,255,0.2)"}`,
                          }}
                          onClick={() =>
                            setRiskForm((f) => ({ ...f, [key]: !f[key as keyof typeof f] }))
                          }
                        >
                          {riskForm[key as keyof typeof riskForm] && (
                            <span style={{ color: "#ff2d2d", fontSize: "12px" }}>✓</span>
                          )}
                        </div>
                        <div>
                          <div className="text-sm" style={{ color: "#e8f4f8" }}>{label}</div>
                          <div className="text-xs font-mono" style={{ color: "#7a9bb0" }}>
                            Risk multiplier: <span style={{ color: "#ff8c00" }}>{mult}</span> · {src}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Resistance Genes */}
                <div>
                  <label className="block text-xs font-mono font-semibold mb-2" style={{ color: "#7a9bb0" }}>
                    DETECTED RESISTANCE GENES (WGS / PCR panel)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {GENE_OPTIONS.map((gene) => {
                      const selected = selectedGenes.includes(gene);
                      return (
                        <button
                          key={gene}
                          onClick={() =>
                            setSelectedGenes((prev) =>
                              prev.includes(gene) ? prev.filter((g) => g !== gene) : [...prev, gene]
                            )
                          }
                          className="px-2.5 py-1 rounded font-mono text-xs font-bold transition-all"
                          style={{
                            background: selected ? "rgba(255,45,45,0.2)" : "rgba(5,10,15,0.6)",
                            border: `1px solid ${selected ? "#ff2d2d" : "rgba(255,255,255,0.08)"}`,
                            color: selected ? "#ff2d2d" : "#7a9bb0",
                          }}
                        >
                          {gene}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={runRiskEngine}
                  disabled={riskLoading}
                  className="w-full py-3.5 rounded-xl font-black text-sm tracking-widest font-mono transition-all"
                  style={{
                    background: riskLoading
                      ? "rgba(0,212,255,0.1)"
                      : "linear-gradient(135deg, rgba(255,45,45,0.3), rgba(255,107,43,0.3))",
                    border: "1px solid rgba(255,45,45,0.4)",
                    color: riskLoading ? "#7a9bb0" : "#ff6b2b",
                    cursor: riskLoading ? "not-allowed" : "pointer",
                  }}
                >
                  {riskLoading ? "⟳ RUNNING BAYESIAN ANALYSIS..." : "⚡ CALCULATE MDR RISK SCORE"}
                </button>
              </div>

              {/* Results Panel */}
              <div className="space-y-4">
                {riskResult ? (
                  <>
                    {/* Risk Score Gauge */}
                    <div
                      className="rounded-xl p-6"
                      style={{
                        background: riskResult.flaggedAsXDR
                          ? "rgba(255, 45, 45, 0.1)"
                          : "rgba(13, 31, 45, 0.8)",
                        border: `1px solid ${RISK_COLORS[riskResult.riskLevel]}44`,
                        boxShadow: `0 0 30px ${RISK_COLORS[riskResult.riskLevel]}15`,
                      }}
                    >
                      {riskResult.flaggedAsXDR && (
                        <div
                          className="px-4 py-2 rounded-lg text-sm font-black font-mono text-center mb-4 threat-pulse"
                          style={{ background: "rgba(255,45,45,0.2)", color: "#ff2d2d", border: "1px solid #ff2d2d55" }}
                        >
                          ⚡ XDR ALERT — EXTENSIVELY DRUG-RESISTANT
                        </div>
                      )}
                      <div className="flex flex-col items-center">
                        <RiskGauge score={riskResult.riskScore} level={riskResult.riskLevel} />
                        <div className="text-center mt-2">
                          <div className="text-xs font-mono" style={{ color: "#7a9bb0" }}>
                            Case ID: <span style={{ color: "#00d4ff" }}>{riskResult.caseId}</span>
                          </div>
                          <div className="text-xs font-mono mt-1" style={{ color: "#7a9bb0" }}>
                            Based on {riskResult.regionalDataPoints} WHO GLASS data points for this region
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Score breakdown */}
                    <div
                      className="rounded-xl p-5"
                      style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 212, 255, 0.12)" }}
                    >
                      <h4 className="font-bold mb-3 text-sm" style={{ color: "#00d4ff" }}>Score Breakdown</h4>
                      <div className="space-y-2 font-mono text-xs">
                        {[
                          { label: "Base rate (WHO GLASS regional)", val: `${riskResult.breakdown.baseRateFromWHOGLASS}%`, color: "#00d4ff" },
                          { label: "Prior antibiotic exposure ×", val: riskResult.breakdown.priorExposureMultiplier, color: riskResult.breakdown.priorExposureMultiplier > 1 ? "#ff8c00" : "#7a9bb0" },
                          { label: "Hospital-acquired ×", val: riskResult.breakdown.hospitalAcquiredMultiplier, color: riskResult.breakdown.hospitalAcquiredMultiplier > 1 ? "#ff8c00" : "#7a9bb0" },
                          { label: "Immunocompromised ×", val: riskResult.breakdown.immunocompromisedMultiplier, color: riskResult.breakdown.immunocompromisedMultiplier > 1 ? "#ff8c00" : "#7a9bb0" },
                          { label: "Infection site ×", val: riskResult.breakdown.infectionSiteMultiplier.toFixed(2), color: "#ffd700" },
                          { label: "Resistance gene contribution +", val: `${riskResult.breakdown.geneContribution}pts`, color: "#ff2d2d" },
                        ].map((row) => (
                          <div key={row.label} className="flex justify-between">
                            <span style={{ color: "#7a9bb0" }}>{row.label}</span>
                            <span style={{ color: row.color }}>{row.val}</span>
                          </div>
                        ))}
                        <div className="border-t pt-2" style={{ borderColor: "rgba(0,212,255,0.15)" }}>
                          <div className="flex justify-between font-bold text-sm">
                            <span style={{ color: "#e8f4f8" }}>FINAL MDR RISK SCORE</span>
                            <span style={{ color: RISK_COLORS[riskResult.riskLevel] }}>
                              {riskResult.riskScore.toFixed(1)} / 100
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Treatment recommendations */}
                    <div
                      className="rounded-xl p-5"
                      style={{ background: "rgba(13, 31, 45, 0.8)", border: "1px solid rgba(0, 255, 157, 0.12)" }}
                    >
                      <h4 className="font-bold mb-3 text-sm" style={{ color: "#00ff9d" }}>
                        🧬 AI Treatment Recommendations
                      </h4>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {riskResult.recommendedAgents.map((agent) => (
                          <span
                            key={agent}
                            className="px-3 py-1.5 rounded-lg text-sm font-mono font-bold"
                            style={{ background: "rgba(0,255,157,0.1)", color: "#00ff9d", border: "1px solid rgba(0,255,157,0.25)" }}
                          >
                            {ANTIBIOTIC_LABELS[agent] || agent}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs" style={{ color: "#7a9bb0", lineHeight: "1.6" }}>
                        Recommendations derived from WHO AWaRe classification + regional resistance data from WHO GLASS 2025.
                        Always confirm with culture & sensitivity results. Consult Infectious Disease specialist for XDR/PDR cases.
                      </p>
                    </div>
                  </>
                ) : (
                  <div
                    className="rounded-xl p-8 flex flex-col items-center justify-center text-center h-full min-h-[400px]"
                    style={{ background: "rgba(13, 31, 45, 0.5)", border: "1px dashed rgba(0, 212, 255, 0.15)" }}
                  >
                    <div className="text-4xl mb-4">🧠</div>
                    <div className="font-bold text-lg mb-2" style={{ color: "#e8f4f8" }}>
                      Bayesian AMR Risk Engine
                    </div>
                    <div className="text-sm max-w-sm" style={{ color: "#7a9bb0", lineHeight: "1.7" }}>
                      Configure the patient and infection profile on the left, then run the engine.
                      <br /><br />
                      The model uses real WHO GLASS 2025 resistance prevalence data as its base prior,
                      then applies evidence-based clinical multipliers to generate an MDR probability score.
                    </div>
                    <div className="mt-4 font-mono text-xs" style={{ color: "#4a7080" }}>
                      Algorithm: Bayesian Multiplier Chain
                      <br />
                      P(MDR) = BaseRate × Π(clinical_multipliers) + gene_contributions
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer
        className="mt-16 py-8 px-6"
        style={{ borderTop: "1px solid rgba(0, 212, 255, 0.08)" }}
      >
        <div className="max-w-screen-2xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div>
              <div className="font-bold text-sm mb-2" style={{ color: "#00d4ff" }}>Data Sources</div>
              <ul className="space-y-1 text-xs" style={{ color: "#7a9bb0" }}>
                <li>• WHO GLASS 2025 (127 countries, 93 pathogen-antibiotic combinations)</li>
                <li>• Lancet GRAM 2024 (204 countries, 1990–2050)</li>
                <li>• NCBI CARD Database (resistance gene registry)</li>
                <li>• CDC AR Threats Report 2024</li>
                <li>• PMC11851393 — ESKAPE retrospective analysis</li>
                <li>• biorXiv 2025.07.03 — ML on 13,000 ESKAPE genomes</li>
              </ul>
            </div>
            <div>
              <div className="font-bold text-sm mb-2" style={{ color: "#00ff9d" }}>Key Findings</div>
              <ul className="space-y-1 text-xs" style={{ color: "#7a9bb0" }}>
                <li>• 39M direct AMR deaths projected 2025–2050</li>
                <li>• 1 in 6 infections globally resistant (2023)</li>
                <li>• 15% annual rise in hospital AMR infections</li>
                <li>• 40% E. coli resistant to 3G cephalosporins</li>
                <li>• 70%+ cephalosporin resistance in Africa</li>
                <li>• MCR-1 colistin resistance: now on 5 continents</li>
              </ul>
            </div>
            <div>
              <div className="font-bold text-sm mb-2" style={{ color: "#ffd700" }}>Why This Matters</div>
              <div className="text-xs" style={{ color: "#7a9bb0", lineHeight: "1.7" }}>
                Every routine surgery, chemotherapy, organ transplant, and ICU stay depends on 
                working antibiotics. AMR threatens to unwind 80 years of modern medicine.
                The pipeline is critically empty — only 12 new antibiotics in clinical trials, 
                none with truly novel mechanisms against Gram-negatives.
              </div>
            </div>
          </div>
          <div className="text-xs font-mono text-center" style={{ color: "#2a4050" }}>
            AMR Intelligence Platform · For research and clinical decision support only · Built with real WHO + Lancet data
          </div>
        </div>
      </footer>
    </div>
  );
}
