# Project Brief: A Records Standard for Policy Evidence — AI-Ready Retrieval

> **AI readiness begins with records readiness.**

| | |
|---|---|
| **Project type** | Capstone research and technology prototype (MVP) |
| **Domain** | Digital records management, policy evidence and AI |
| **Target environment** | Malaysian public sector, Ministry of Education Malaysia (KPM) |
| **Technology stack** | TypeScript, Next.js, PostgreSQL + pgvector, GitHub, Vercel |
| **Version / date** | 1.0, 3 December 2026 |

---

## 1. Purpose

Build a Minimum Viable Product (MVP) that shows how a structured records standard makes policy evidence more **available, reliable, accessible and retrievable** through AI.

The standard is the main research contribution. The prototype shows that standardised, AI-ready records lead to AI answers that are accurate, relevant and traceable.

## 2. Problem

Government agencies produce large volumes of digital records, but:

- metadata is inconsistent and storage is fragmented
- classification is inadequate
- contextual information is missing

As a result, reliable evidence is hard to find when policy is being developed. These gaps grow when AI, especially Retrieval-Augmented Generation (RAG), is placed on top of existing records, because it can produce incomplete, misleading or unsupported answers.

## 3. Objectives

1. Set standard metadata and record elements for policy evidence.
2. Make digital records ready for AI-powered retrieval.
3. Show that structured records improve retrieval accuracy and relevance.
4. Let users retrieve evidence with references to the original source documents.
5. Support evidence-based policy development and decision-making.

## 4. Solution Components

| Component | What it delivers |
|---|---|
| **A. Records standard framework** | A proposed metadata standard for policy evidence |
| **B. Digital records preparation** | A controlled set of sample records: policy papers, reports, guidelines, circulars and evaluations in PDF, Word or text |
| **C. AI retrieval** | Semantic search and AI-assisted question answering |
| **D. Evidence traceability** | Every answer names its source document and, where possible, the page or section |

## 5. The Records Standard (Core Contribution)

### Metadata fields
Record ID · Title · Document Type · Policy Area · Subject/Keywords · Authoring Agency · Date Created · Date Approved/Issued · Version · Record Status · Source/Reference · Access Classification · Retention Category · Summary/Abstract · Evidence Context · Related Policy or Decision

### Metadata categories

| Category | Elements | Purpose |
|---|---|---|
| Identification | Record ID, Title | Unique identification |
| Description | Subject, Keywords, Abstract | Content discovery |
| Context | Agency, Author, Policy Area | Institutional context |
| Temporal | Created Date, Approved Date | Chronology |
| Management | Version, Status, Retention | Records lifecycle |
| Access | Security Classification, Access Rights | Information governance |
| Evidence | Evidence Context, Findings, Related Decision | Interpreting the evidence |
| Technical | File Format, Source, Checksum | Integrity and traceability |

### AI-readiness principles
1. **Discoverability:** records can be found efficiently.
2. **Contextual integrity:** records keep their meaning and institutional context.
3. **Authenticity:** source and identity can be established.
4. **Reliability:** records are dependable evidence.
5. **Traceability:** AI answers link back to original evidence.
6. **Interoperability:** metadata can be exchanged between systems.
7. **Accessibility and governance:** retrieval respects authorised access rights.

## 6. Core Functionality

1. **Records registration and metadata standardisation:** register documents using the standard.
2. **Document upload and processing:** extract text, attach metadata and split into chunks for indexing.
3. **Semantic retrieval:** ask questions in natural language, for example *"What evidence supports the implementation of digital education policies?"*
4. **AI-assisted evidence generation (RAG):** a short answer with supporting excerpts, document title, Record ID and page references. The system says clearly when there is not enough evidence.
5. **Evidence traceability and verification:** inspect the original document and passages, with version awareness.

> The system must never present unsupported AI-generated statements as verified policy evidence.

## 7. Architecture

**Workflow:** Upload → Add metadata → Extract text → Clean and chunk → Embed and index → Retrieve → Generate answer → Human verification

```
User Interface
   ↓
Next.js Application (TypeScript)
   ↓
Document Upload & Metadata Processing
   ↓
Text Extraction & Chunking
   ↓
Embedding Generation & Vector Index (PostgreSQL + pgvector)
   ↓
Semantic Retrieval
   ↓
LLM / RAG Answer Generation
   ↓
Evidence References & Source Verification
```

| Layer | Technology |
|---|---|
| Frontend / UI | Next.js, React, Tailwind CSS |
| Language | TypeScript |
| Database / vectors | PostgreSQL + pgvector |
| AI | Embedding API, LLM API |
| Parsing | pdf-parse (PDF), mammoth (DOCX) |
| Code and deployment | GitHub, Vercel |

### MVP screens
1. **Dashboard:** record counts by policy area and type, processing status, search box.
2. **Records registration:** metadata form and document upload.
3. **AI evidence search:** query, results, excerpts, AI answer, sources.
4. **Evidence verification:** original document, metadata, passages, page or section, version.

## 8. Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Upload sample policy evidence documents | High |
| FR-02 | Register standardised metadata | High |
| FR-03 | Extract document text | High |
| FR-04 | Generate chunks and embeddings | High |
| FR-05 | Natural-language search | High |
| FR-06 | Generate evidence-grounded AI answers | High |
| FR-07 | Show references and source passages | High |
| FR-08 | Inspect original documents | High |
| FR-09 | Display retrieval results and metadata | Medium |
| FR-10 | Basic document and version management | Medium |

**Non-functional:** accuracy (grounded answers), security (access controls), transparency (visible sources), usability, scalability, maintainability, performance.

## 9. Scope

**In scope:** the records standard, sample records preparation, AI retrieval and evidence traceability.

**Out of scope:** replacing ERMS/DDMS; automating policy approval; replacing professional records decisions; unrestricted access to confidential records; government-wide infrastructure; autonomous policy decisions; claims of legal or regulatory compliance without formal assessment.

## 10. Data Governance and Security

- Use only publicly available government documents or synthetic records.
- Do not upload classified, restricted or personal records without formal authorisation.
- Keep API keys out of the repository; use environment variables in Vercel.
- Do not send restricted information to external AI providers.
- Preserve source identity, version and provenance of evidence.
- Keep a human verifying AI answers.
- The prototype is a research demonstration and **not** an approved KPM or Government of Malaysia production system.

## 11. Stakeholders

**Key partners and data sources (Malaysia):** Ministry of Digital · National Archives of Malaysia · Chief Government Security Office · National Digital Department · State Education Departments · District Education Offices

**Intended users:** civil servants · policy officers · data analysts

## 12. Programme Learning and International Benchmarking

**Takeaways from the CPS-SC programme:** the 5 YES's principle, the complexity framework, policy modelling.

| New Zealand: governance | Australia: governance |
|---|---|
| Future thinking | Shared risks and governance |
| The Shell 7 Questions approach | 5 levers: regulation, **metadata standardisation**, convening, funding, procurement |
| Foresight, strategy, planning | Change triage: assessing your 8 lenses |
| Dynamic adaptive policy pathways | |
| Cost-benefit analysis | |

## 13. Alignment with the SDGs

- **SDG 9:** Industry, Innovation and Infrastructure
- **SDG 16:** Peace, Justice and Strong Institutions

## 14. Success Criteria and Evaluation

**The MVP succeeds when:**
1. a user can upload a sample document
2. its standardised metadata is captured and stored
3. its content is extracted and processed
4. AI retrieval finds relevant evidence
5. AI generates a grounded answer
6. source references are displayed
7. users can verify answers against the originals
8. the app is accessible through Vercel

| Evaluation area | Measure |
|---|---|
| Metadata completeness | % of required fields completed |
| Retrieval relevance | Relevance of passages to the question |
| Retrieval accuracy | Whether the relevant evidence is retrieved |
| Source traceability | % of answers with verifiable citations |
| Answer faithfulness | Whether answers are supported by the evidence |
| Usability | User feedback and task completion |
| Processing performance | Time to process and retrieve |

*Thresholds will be set after testing with a representative sample dataset.*

## 15. Outputs, Outcomes and Impact

**Outputs:** an AI-ready records standard · a metadata framework · a working retrieval MVP · technical architecture documentation · an evaluation report

**Outcomes:** better records readiness · more consistent records description · more accessible policy evidence · transparent AI retrieval · stronger evidence-based decision-making

**Long-term impact:** stronger institutional knowledge management · continuity of government information · public-sector digital transformation · accountable, evidence-informed policy · responsible AI adoption in records management

## 16. Implementation Roadmap

| Phase | Activities | Deliverable |
|---|---|---|
| 1 | Define the records standard and metadata | Metadata framework |
| 2 | Build the Next.js / TypeScript app | Basic application |
| 3 | Document upload and processing | Processing module |
| 4 | Embeddings and semantic retrieval | Retrieval engine |
| 5 | RAG with source citations | AI evidence search |
| 6 | Test, evaluate and refine | Evaluation report |
| 7 | Deploy through GitHub and Vercel | Working MVP |

## 17. Future Development

- Integration with DDMS and other government records systems
- Interoperability with national records management standards
- Automated metadata extraction and AI-assisted classification
- Advanced records lifecycle management
- Bilingual retrieval (Bahasa Malaysia and English)
- Explainable AI and evidence confidence indicators
- Integration with institutional knowledge repositories

## 18. Positioning

This is **not** just an AI chatbot for searching government documents. It demonstrates that a structured records standard is the foundation for **trustworthy AI-assisted retrieval of policy evidence**. Without reliable, contextualised, standardised and traceable records, AI retrieval may produce incomplete, misleading or unsupported information.
