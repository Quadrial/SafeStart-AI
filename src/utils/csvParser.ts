import type { TakeFiveAssessment } from '../types'

export interface CsvImportResult {
  assessments: TakeFiveAssessment[]
  errors: string[]
}

// Phase 3: PapaParse CSV import for historical GMC inspection logs.
export async function parseInspectionsCsv(_file: File): Promise<CsvImportResult> {
  void _file
  return {
    assessments: [],
    errors: ['CSV import will be wired in Phase 3.'],
  }
}
