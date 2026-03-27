# Drug Cross-Department Navigator

Build a drug interaction knowledge graph, aggregate patient-wide prescription data, detect cross-department prescribing risks, and generate accessible "drug social reports" using LLM to help doctors understand the potential risks of combined medications and provide alternative options.

## Project Background

In large general hospitals, patients often need to visit different departments due to multiple conditions. Doctors in one department may not fully understand a patient's medications prescribed in other departments, which can lead to drug interaction risks.

This tool constructs a drug interaction knowledge graph, aggregates patient-wide prescription data, automatically detects cross-department prescribing risks, and generates intuitive visualization reports.

## Core Features

- **Drug Interaction Knowledge Graph**: Built-in 50+ common drug interaction data
- **Cross-Department Risk Detection**: Identifies multi-drug combination risks for patients visiting multiple departments
- **ECharts Visualization**: Drug network graphs, risk heatmaps, risk distribution charts
- **Plain Language Reports**: Optional LLM-generated understandable risk descriptions
- **CLI Tool**: Command-line analysis of prescription data with HTML report output

## Tech Stack

- Node.js / TypeScript CLI
- Knowledge Graph
- ECharts Visualization

## Installation

```bash
# After cloning the project, enter the directory
cd drug-cross-dept-navigator

# Install dependencies
npm install

# Compile TypeScript
npm run build
```

## Usage

### Preparing Prescription Data

Create a CSV file with the following fields:

| Field | Description | Example |
|-------|-------------|---------|
| `patient_id` | Patient unique ID | P001 |
| `patient_name` | Patient name | Zhang San |
| `department` | Department visited | Cardiology |
| `drug_name` | Drug name | Warfarin |
| `dosage` | Dosage | 5mg |
| `start_date` | Start date | 2024-01-01 |
| `end_date` | End date | 2024-01-31 |

**Sample CSV Content:**

```csv
patient_id,patient_name,department,drug_name,dosage,start_date,end_date
P001,Zhang San,Cardiology,Warfarin,5mg,2024-01-01,2024-01-31
P001,Zhang San,Neurology,Aspirin,100mg,2024-01-05,2024-01-31
P002,Li Si,Endocrinology,Metformin,500mg,2024-01-01,2024-02-28
```

### Running Analysis

```bash
# Basic usage - with sample data
npm run analyze -- --input data/sample-orders.csv

# Specify output path
npm run analyze -- --input data/sample-orders.csv --output output/my-report.html

# Show only high-risk cases (severity >= 4)
npm run analyze -- --input data/sample-orders.csv --min-severity 4

# Enable LLM plain language generation (requires .env configuration)
npm run analyze -- --input data/sample-orders.csv --llm
```

### Previewing Reports

```bash
# Start local server (default port 3000)
npm run serve -- --file output/risk-report.html

# Specify port
npm run serve -- --file output/risk-report.html --port 8080
```

## Command Line Arguments

### analyze Command

| Argument | Description | Default | Example |
|----------|-------------|---------|---------|
| `-i, --input <file>` | Input prescription CSV file path | **Required** | `-i data/orders.csv` |
| `-o, --output <file>` | Output HTML report path | `output/risk-report.html` | `-o output/report.html` |
| `-m, --min-severity <level>` | Minimum severity filter (1-5) | `1` | `-m 3` |
| `--llm` | Enable LLM plain language generation | `false` | `--llm` |

**Severity Level Guide:**

| Level | Risk Level | Description |
|-------|------------|-------------|
| 1 | Very Low Risk | Almost harmless, routine monitoring sufficient |
| 2 | Low Risk | Generally safe, monitor for symptoms |
| 3 | Medium Risk | Requires attention, use as prescribed |
| 4 | High Risk | Requires vigilance, contact doctor if necessary |
| 5 | Very High Risk | Urgent, contact doctor immediately |

### serve Command

| Argument | Description | Default | Example |
|----------|-------------|---------|---------|
| `-f, --file <file>` | HTML report path to preview | **Required** | `-f output/report.html` |
| `-p, --port <port>` | Server port | `3000` | `-p 8080` |

## Report Output Guide

The generated HTML report contains the following sections:

### 1. Risk Summary Panel

Displays overall risk statistics at the top:
- **Cross-Department Patients**: Number of patients visiting multiple departments
- **High/Medium/Low Risk Cases**: Drug interaction counts by risk level

### 2. Drug Social Network Graph

Displays drug interaction relationships:
- **Node Size**: Indicates drug frequency
- **Node Color**: Colored by risk level (red=high, yellow=medium, green=low)
- **Edges**: Indicate interactions between two drugs
- **Edge Thickness**: Indicates interaction risk level

**How to Read:**
- Drugs at the network center are core medications
- Drugs connected to high-risk nodes (red) require special attention
- Dense edges indicate higher multi-drug combination risks

### 3. Risk Heatmap

Displays drug combination risk levels in matrix format:
- Horizontal and vertical axes show drug names
- Color intensity indicates risk level
- Click cells for detailed explanations

### 4. Risk Distribution Pie Chart

Shows the proportion of each risk level:
- Pie slice size indicates case count for that level
- Hover for exact numbers

### 5. Risk Details Table

Lists complete information for each risk case:

| Field | Description |
|-------|-------------|
| Patient ID | Patient identifier |
| Patient Name | Patient name (de-identified) |
| Drugs Involved | Drug pairs with interactions |
| Risk Level | 1-5 risk assessment |
| Department Combination | Prescribing department combination |
| Interaction Type | Pharmacological mechanism |
| Recommendations | Suggested actions |

## LLM Plain Language Mode

When `--llm` is enabled, the system generates accessible "drug social stories" for high-risk cases:

> **Warfarin + Aspirin**: This combination is like "two teammates who both love to stop bleeding." Warfarin is responsible for anticoagulation, and aspirin also inhibits platelets. When combined, the bleeding risk greatly increases. It's like two people pulling on the same horse to make it stop, and the horse might just fall down. Consider consulting your doctor about adjustments.

When LLM API is not configured, the system uses built-in templates for plain language descriptions.

## FAQ

**Q: How to handle unknown drugs?**
A: The system ignores drugs not in the knowledge graph and logs warnings. You can add new drug interaction data in `data/drug-interactions.json`.

**Q: Is LLM functionality required?**
A: No. LLM functionality is optional. When not configured, the system uses built-in templates for plain language descriptions.

**Q: How to view only high-risk cases?**
A: Use `--min-severity 4` parameter to filter.

**Q: What if the report won't open?**
A: Use a modern browser (Chrome, Firefox, Edge). Internet Explorer is not supported.

## Example Output Screenshot Description

After running analysis, an interactive HTML report is generated with the following visualizations:

### 1. Drug Social Network Graph

```
+-------------------------------------------------------------+
|                    Drug Social Network                      |
|                                                             |
|           Warfarin                      Aspirin              |
|             o===================================o               |
|            /|\                      /|\                      |
|           / | \                    / | \                     |
|          /  |  \                  /  |  \                    |
|     Amiodaroneo  |   oSpironolactone     oIbuprofen  |   oClopidogrel          |
|           \ |  /                  \  |  /                     |
|            \| /                    \ | /                      |
|             o                       o                       |
|          Amiodarone===================================Digoxin                    |
|                                                             |
|  o Node size = Drug frequency    Edge thickness = Risk level |
|  o Red=High risk  Yellow=Medium risk  Green=Low risk          |
+-------------------------------------------------------------+
```

**Chart Features:**
- Network center shows core medications (e.g., Warfarin, Aspirin)
- Red edges indicate high-risk drug pairs (e.g., Warfarin+Aspirin)
- Node size reflects drug frequency in the data
- Hover over nodes to show drug name and occurrence count
- Click nodes to highlight all interactions of that drug

### 2. Risk Heatmap

```
+-------------------------------------------------------------+
|                    Drug Risk Heatmap                         |
|           Warfarin  Aspirin  Ibuprofen  Spironolactone  Digoxin  Amiodarone |
|     Warfarin   -      5       4       3       3       4      |
|     Aspirin    5      -       3       2       2       3      |
|     Ibuprofen   4       3       -       2       2       2      |
|     Spironolactone   3       2       2       -       3       2      |
|     Digoxin    3       2       2       3       -       5      |
|     Amiodarone   4       3       2       2       5       -      |
|                                                             |
|     Color intensity: ===== 5 (Very High Risk)  ==== 4 (High Risk)             |
|               === 3 (Medium Risk)      == 2 (Low Risk)                |
|               = 1 (Very Low Risk)      [ ] No risk/not tested              |
+-------------------------------------------------------------+
```

**Chart Features:**
- Matrix format showing pairwise drug combination risk levels
- Color intensity intuitively represents risk levels
- Click cells for detailed explanations (interaction mechanism, recommendations)

### 3. Risk Distribution Pie Chart

```
+-------------------------------------------------------------+
|                    Risk Level Distribution                   |
|                                                             |
|                    +-----------+                            |
|                 High |   High   |                            |
|               Risk  |   Risk   |                           |
|              20 cases|   54%    |                           |
|                    +-----------+                            |
|         +---------------+                                   |
|      Medium |    Medium   |                                   |
|    Risk     |    Risk     |                                  |
|    16 cases |    43%      |                                  |
|         +---------------+                                   |
|              +-------+                                      |
|           Low |  Low   |                                      |
|          Risk |  Risk  |                                    |
|           1 case|   3%   |                                    |
|              +-------+                                      |
+-------------------------------------------------------------+
```

**Chart Features:**
- Pie slice size indicates case count for each risk level
- Hover for exact numbers and percentages
- Colors: Red=High risk, Orange=Medium risk, Green=Low/Very low risk

### 4. Risk Summary Panel

```
+-------------------------------------------------------------+
|  [Chart] Risk Summary                                        |
|                                                             |
|  +-------------+  +-------------+  +-------------+        |
|  |  Cross-Dept |  |   High Risk |  | Medium Risk |        |
|  |  Patients   |  |    20 cases |  |  16 cases   |        |
|  |    15       |  |             |  |             |        |
|  +-------------+  +-------------+  +-------------+        |
|                                                             |
|  Detection Time: 2024-01-15 14:30:25                        |
+-------------------------------------------------------------+
```

**Panel Features:**
- Fixed display at top
- Shows total cross-department patients, high/medium/low risk case counts
- Shows report generation time

### 5. Risk Details Table

```
+--------------------------------------------------------------------------+
| Patient ID | Patient Name | Drugs Involved      | Risk Level | Dept Combo | Recommendations |
|-----------+------------+---------------------+-----------+-----------+----------------|
| P001      | Zhang*     | Warfarin+Aspirin     | 5-Very High| Cardio+Neuro| Urgent Contact |
| P003      | Wang*      | ACEI+Spironolactone  | 4-High     | Nephro+Cardio| Close Monitor |
| P005      | Zhao*      | Digoxin+Amiodarone   | 5-Very High| Cardio+Endo | Urgent Contact |
| P008      | Qian*      | Metoprolol+Verapamil | 4-High     | Cardio+CardioSurg| Adjust Meds |
+----------+------------+---------------------+-----------+-----------+----------------+
```

**Table Features:**
- Complete listing of each risk case
- Patient names de-identified (surname preserved, given name replaced with *)
- Sorted by risk level in descending order
- Supports sorting and filtering

## Project Structure

```
drug-cross-dept-navigator/
├── src/
│   ├── types/           # TypeScript type definitions
│   │   ├── order.types.ts      # Prescription data types
│   │   ├── graph.types.ts      # Knowledge graph types
│   │   └── risk.types.ts       # Risk detection types
│   ├── utils/           # Utility functions
│   │   ├── csv.loader.ts       # CSV data loader
│   │   └── logger.ts           # Logger utility
│   ├── services/        # Core services
│   │   ├── drug-graph.service.ts    # Drug graph service
│   │   ├── risk-detector.service.ts # Risk detection service
│   │   ├── report.service.ts         # Report generation service
│   │   └── llm.service.ts            # LLM service
│   ├── commands/         # CLI commands
│   │   ├── analyze.command.ts        # Analyze command
│   │   └── serve.command.ts          # Serve command
│   └── templates/        # HTML templates
│       └── report.template.html       # Report template
├── data/
│   ├── sample-orders.csv        # Sample prescription data
│   ├── drug-interactions.json   # Drug interaction data
│   └── README.md                 # Data description
├── output/               # Output report directory
├── tests/                # Unit tests
├── .env.example          # Environment variable template
└── package.json
```

## License

MIT

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
