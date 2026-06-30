import {
  pgTable,
  serial,
  text,
  real,
  integer,
  timestamp,
  varchar,
  jsonb,
  boolean,
} from "drizzle-orm/pg-core";

// ESKAPE Pathogens tracked by WHO priority list
export const pathogens = pgTable("pathogens", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  commonName: text("common_name").notNull(),
  gramStain: varchar("gram_stain", { length: 10 }).notNull(), // positive | negative
  whoThreatLevel: varchar("who_threat_level", { length: 20 }).notNull(), // critical | high | medium
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Antibiotics with WHO AWaRe classification
export const antibiotics = pgTable("antibiotics", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 20 }).notNull().unique(),
  name: text("name").notNull(),
  drugClass: text("drug_class").notNull(),
  whoAware: varchar("who_aware", { length: 10 }).notNull(), // Access | Watch | Reserve
  isLastResort: boolean("is_last_resort").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Real resistance data by pathogen + antibiotic + region (from WHO GLASS 2025 + Lancet GRAM)
export const resistanceData = pgTable("resistance_data", {
  id: serial("id").primaryKey(),
  pathogenCode: varchar("pathogen_code", { length: 20 }).notNull(),
  antibioticCode: varchar("antibiotic_code", { length: 20 }).notNull(),
  region: varchar("region", { length: 50 }).notNull(),
  resistancePercent: real("resistance_percent").notNull(),
  sampleSize: integer("sample_size").notNull(),
  year: integer("year").notNull(),
  trend: varchar("trend", { length: 10 }).notNull(), // rising | stable | declining
  trendRate: real("trend_rate"), // % change per year
  dataSource: text("data_source").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Clinical cases submitted for AI risk scoring
export const clinicalCases = pgTable("clinical_cases", {
  id: serial("id").primaryKey(),
  caseId: varchar("case_id", { length: 50 }).notNull().unique(),
  pathogenCode: varchar("pathogen_code", { length: 20 }).notNull(),
  region: varchar("region", { length: 50 }).notNull(),
  infectionSite: varchar("infection_site", { length: 50 }).notNull(), // bloodstream | urinary | respiratory | wound
  priorAntibioticExposure: boolean("prior_antibiotic_exposure").default(false).notNull(),
  hospitalAcquired: boolean("hospital_acquired").default(false).notNull(),
  patientAge: integer("patient_age"),
  immunocompromised: boolean("immunocompromised").default(false).notNull(),
  riskScore: real("risk_score"), // 0-100 MDR probability score
  recommendedAgents: jsonb("recommended_agents"), // array of antibiotic codes
  resistanceGenes: jsonb("resistance_genes"), // detected resistance determinants
  flaggedAsXDR: boolean("flagged_as_xdr").default(false).notNull(), // extensively drug-resistant
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Global mortality forecasts (from Lancet GRAM 2024)
export const mortalityForecasts = pgTable("mortality_forecasts", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  region: varchar("region", { length: 50 }).notNull(),
  directDeaths: integer("direct_deaths").notNull(), // deaths directly attributed to AMR
  associatedDeaths: integer("associated_deaths").notNull(), // deaths with AMR contribution
  scenario: varchar("scenario", { length: 30 }).notNull(), // baseline | improved_care | new_antibiotics
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Resistance gene intelligence
export const resistanceGenes = pgTable("resistance_genes", {
  id: serial("id").primaryKey(),
  geneId: varchar("gene_id", { length: 30 }).notNull().unique(),
  geneName: text("gene_name").notNull(),
  mechanism: text("mechanism").notNull(), // beta-lactamase | efflux pump | target modification | etc
  antibioticClassesAffected: jsonb("antibiotic_classes_affected").notNull(),
  pathogensCarrying: jsonb("pathogens_carrying").notNull(),
  isTransferable: boolean("is_transferable").default(true).notNull(), // plasmid-mediated?
  prevalenceGlobal: real("prevalence_global"), // % of isolates carrying this gene globally
  firstDetected: integer("first_detected"), // year
  clinicalImpact: varchar("clinical_impact", { length: 20 }).notNull(), // critical | high | moderate
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
