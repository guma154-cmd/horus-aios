# 4BPM Visual Guide - Operations Platform

## 1) Product Visual Intent

This interface must look like a real critical-operations platform:
- modern
- technological
- clean
- professional
- operational
- responsive for desktop and mobile

Design principles:
- dark mode is default
- information hierarchy must be obvious in under 2 seconds
- critical status must dominate visual attention
- aesthetics serve operational speed, not decoration

## 2) Brand and Color System

### Base Palette (Dark Tech)

- `bg-900`: `#070B12` (deep background)
- `bg-850`: `#0B111A` (app shell)
- `bg-800`: `#111926` (panel background)
- `bg-700`: `#192436` (elevated cards)
- `graphite-500`: `#2A3548` (borders, separators)
- `text-100`: `#EAF2FF` (primary text)
- `text-300`: `#A8B6CC` (secondary text)
- `text-500`: `#70819B` (muted text)

### Accent Palette

- `accent-electric`: `#2E8BFF` (primary action, links, selected states)
- `accent-cyan`: `#12D6FF` (telemetry highlights, data traces)
- `accent-teal`: `#00C2A8` (healthy data emphasis)

### Operational Status Colors (Strict Semantic Mapping)

- `status-operational`: `#20D47F` (green)
- `status-degraded`: `#F4C145` (yellow)
- `status-unstable`: `#FF8A2A` (orange)
- `status-critical`: `#FF4D5A` (red)
- `status-action`: `#2E8BFF` (blue; reboot, maintenance, in progress)

Rules:
- never use status color without status text
- critical and unstable must use high-contrast badge + icon
- chart colors must reuse semantic status mapping

## 3) Typography and Information Density

Typography stack:
- primary UI: `Manrope`
- numeric telemetry and logs: `JetBrains Mono`

Scale:
- page title: `28/34`, weight `700`
- section title: `20/26`, weight `600`
- card title: `16/22`, weight `600`
- metric big number: `32/36`, weight `700`, mono optional
- body: `14/20`, weight `500`
- compact labels: `12/16`, weight `600`
- log rows: `12/18`, mono `500`

Rules:
- use no more than 3 text emphasis levels per block
- avoid paragraphs on dashboard surface
- render critical values as numeric first, explanation second

## 4) Layout and Responsive Grid

Desktop (>=1280):
- fixed top header
- left navigation rail
- 12-column content grid
- primary KPI strip on top
- incidents and events always visible above fold

Tablet (768-1279):
- collapsible side rail
- 8-column content grid
- cards reorganized to 2 columns

Mobile (<=767):
- compact top bar + bottom quick actions
- single column stack
- sticky severity filter and search
- camera card simplified with expandable details

Spacing system:
- base spacing unit `8px`
- card padding `16px` desktop, `12px` mobile
- section gaps `24px` desktop, `16px` mobile

## 5) Core Components (Operational Standard)

### Camera Card

Must include:
- camera name + IP
- status badge
- health score ring (0-100)
- ping, loss, latency
- protocol chips: RTSP, ONVIF, SNMP, Watchdog
- last event timestamp + short text
- actions: `Details`, `Manual Action`

Visual states:
- normal: subtle border
- degraded/unstable: colored left rail + icon
- critical/offline: alert glow + priority ordering

### Status Badge

Structure:
- colored dot/icon
- short label (`Operational`, `Degraded`, `Unstable`, `Offline`, `Recovering`)
- optional duration (`for 03m`)

### Health Indicator

- ring + number + trend arrow
- trend window options: `15m`, `1h`, `24h`

### Telemetry Block

- compact metrics with sparkline
- low-latency visual updates
- hard cap on text verbosity

### Incident Timeline

- vertical timeline with severity markers
- each row: time, camera, incident type, action taken, outcome
- quick filter by severity and camera

### Events Table

- dense but readable rows
- sticky header
- sort by time and severity
- status icon + text + source protocol

### Watchdog History

- sequence view: detect -> alert -> decision -> recovery -> result
- show cooldown and retry counters explicitly

### Buttons

- primary: electric blue fill
- secondary: dark outlined
- danger: red outlined with confirmation
- disabled state must remain legible

### Modals

- max width 640px desktop, full height sheet on mobile
- critical actions require explicit confirmation text

### Alerts

- top-right stack desktop, top sheet mobile
- each alert includes camera, severity, cause, timestamp

### Filters

- severity chips, camera group, protocol, date range
- always visible in dashboard context

### Header

- product title, environment marker, global health, quick search

### Side Menu

- dashboard
- cameras
- incidents
- watchdog history
- events/logs
- settings

### Charts and Mini Charts

- dark chart area, low visual noise
- 2 primary line weights only
- no 3D effects, no glossy visuals
- tooltip with exact time and value

## 6) Dashboard Composition (NOC Feel)

Top strip:
- total cameras
- operational
- degraded
- unstable
- offline
- active incidents
- ongoing recoveries

Main body:
- left: camera grid/list with priority sorting
- right top: active incidents
- right middle: recent events
- right bottom: telemetry summary

Immediate attention rules:
- offline and critical cards always float to top
- active recovery cards use blue action state
- latest automatic action and latest reboot are pinned in summary

## 7) Motion and Iconography

Motion:
- micro-animations only (150-220ms)
- smooth transitions on filter, sort, and status updates
- pulse only for critical live states

Iconography:
- single icon set across app (outline, consistent stroke)
- mandatory icons for status, protocol, watchdog actions, alerts

## 8) Accessibility and Operational Readability

- minimum contrast ratio 4.5:1 for regular text
- minimum hit area 40x40 on touch devices
- color is never the only status signal
- keyboard navigation for filters, table, and modal actions

## 9) Future-Ready Extensions

Prepared but not mandatory in v1:
- camera location map layer
- model profile visual overlays
- custom NOC wallboard mode
- per-model protocol capability badges

## 10) Implementation Order

1. Apply tokens and typography globally
2. Implement shell layout (header + side menu + responsive grid)
3. Build camera card, status badge, telemetry block
4. Build incidents timeline and events table
5. Add micro-interactions and chart styling
6. Validate mobile readability and action flow

## 11) Revisão UX

- Antes de aprovar mudanças na interface, revisar [ux-review-checklist.md](ux-review-checklist.md).
- Se a mudança afetar alertas, hierarquia visual, leitura rápida ou toque mobile, a checklist passa a ser obrigatória.
- Se o operador não entender o estado da tela em poucos segundos, a tela ainda não está pronta.
