import type { CandidateFile } from '../domain/types';

/**
 * VOORBEELDGEGEVENS — fictieve bestanden van een fictieve tweedejaars student.
 * De data is relatief aan "vandaag" opgebouwd, zodat de demo altijd realistisch oogt.
 * Er wordt niets van een echt account opgehaald.
 */

const MB = 1024 * 1024;
const KB = 1024;

const daysAgo = (n: number) => {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d.toISOString();
};

type Raw = Omit<CandidateFile, 'lastUsed'> & { days: number | null };

const RAW: Raw[] = [
  // — losse rommel —
  { id: 'f01', name: 'Schermafbeelding 2025-09-14 101233.png', ext: 'png', sizeBytes: 1.3 * MB, location: 'OneDrive › Afbeeldingen › Schermafbeeldingen', days: 450, sharedWith: 0, origin: 'screenshots' },
  { id: 'f02', name: 'Schermafbeelding 2025-11-03 154410.png', ext: 'png', sizeBytes: 0.9 * MB, location: 'OneDrive › Afbeeldingen › Schermafbeeldingen', days: 400, sharedWith: 0, origin: 'screenshots' },
  { id: 'f03', name: 'Schermafbeelding 2026-02-19 093015.png', ext: 'png', sizeBytes: 2.1 * MB, location: 'OneDrive › Afbeeldingen › Schermafbeeldingen', days: 292, sharedWith: 0, origin: 'screenshots' },
  { id: 'f04', name: 'VSCodeUserSetup-x64-1.93.1.exe', ext: 'exe', sizeBytes: 96 * MB, location: 'OneDrive › Downloads', days: 410, sharedWith: 0, origin: 'downloads' },
  { id: 'f05', name: 'brightspace_export (3).zip', ext: 'zip', sizeBytes: 48 * MB, location: 'OneDrive › Downloads', days: 330, sharedWith: 0, origin: 'downloads' },
  { id: 'f06', name: 'Rooster_blok1_2025-2026.pdf', ext: 'pdf', sizeBytes: 220 * KB, location: 'OneDrive › Downloads', days: 380, sharedWith: 0, origin: 'downloads' },
  { id: 'f07', name: 'Document1.docx', ext: 'docx', sizeBytes: 18 * KB, location: 'OneDrive › Documenten', days: 260, sharedWith: 0, origin: 'documents' },
  { id: 'f08', name: 'IMG_4471.HEIC', ext: 'heic', sizeBytes: 3.2 * MB, location: 'OneDrive › Bureaublad', days: 215, sharedWith: 0, origin: 'desktop' },

  // — oude versies & dubbel —
  { id: 'f09', name: 'Onderzoeksplan_v1.docx', ext: 'docx', sizeBytes: 1.1 * MB, location: 'OneDrive › Minor Communicatie › Onderzoek', days: 95, sharedWith: 0, origin: 'documents' },
  { id: 'f10', name: 'Onderzoeksplan_v2.docx', ext: 'docx', sizeBytes: 1.4 * MB, location: 'OneDrive › Minor Communicatie › Onderzoek', days: 88, sharedWith: 0, origin: 'documents' },
  { id: 'f11', name: 'Onderzoeksplan_v3_feedback.docx', ext: 'docx', sizeBytes: 1.6 * MB, location: 'OneDrive › Minor Communicatie › Onderzoek', days: 80, sharedWith: 0, origin: 'documents' },
  { id: 'f12', name: 'Onderzoeksplan_definitief.docx', ext: 'docx', sizeBytes: 1.7 * MB, location: 'OneDrive › Minor Communicatie › Onderzoek', days: 61, sharedWith: 0, origin: 'documents' },
  { id: 'f13', name: 'Pitch SHIFT (1).pptx', ext: 'pptx', sizeBytes: 24 * MB, location: 'OneDrive › Downloads', days: 70, sharedWith: 0, origin: 'downloads', contentHash: 'h-pitch' },
  { id: 'f14', name: 'Pitch SHIFT.pptx', ext: 'pptx', sizeBytes: 24 * MB, location: 'OneDrive › Minor Communicatie', days: 40, sharedWith: 0, origin: 'documents', contentHash: 'h-pitch' },
  { id: 'f15', name: 'Logboek stage - kopie.xlsx', ext: 'xlsx', sizeBytes: 310 * KB, location: 'OneDrive › Jaar 1 › Stage-oriëntatie', days: 520, sharedWith: 0, origin: 'documents' },
  { id: 'f16', name: 'Logboek stage.xlsx', ext: 'xlsx', sizeBytes: 330 * KB, location: 'OneDrive › Jaar 1 › Stage-oriëntatie', days: 500, sharedWith: 0, origin: 'documents' },

  // — gedeeld met anderen —
  { id: 'f17', name: 'Interview_respondent3_ruw.m4a', ext: 'm4a', sizeBytes: 64 * MB, location: 'OneDrive › Minor Communicatie › Interviews', days: 75, sharedWith: 3, sharedNames: ['Pèpe', 'Robbie', 'Sanne'], origin: 'shared-project' },
  { id: 'f18', name: 'Projectgroep 4 – planning blok 1.xlsx', ext: 'xlsx', sizeBytes: 140 * KB, location: 'OneDrive › Minor Communicatie', days: 120, sharedWith: 4, sharedNames: ['Pèpe', 'Robbie', 'Sanne', 'Daan'], origin: 'shared-project' },
  { id: 'f19', name: 'Poster concept_bewerkbaar.psd', ext: 'psd', sizeBytes: 212 * MB, location: 'OneDrive › Jaar 1 › Project Branding', days: 430, sharedWith: 2, sharedNames: ['Lotte', 'Mehmet'], origin: 'shared-project' },
  { id: 'f20', name: 'Enquête resultaten export.csv', ext: 'csv', sizeBytes: 860 * KB, location: 'OneDrive › Minor Communicatie › Onderzoek', days: 50, sharedWith: 1, sharedNames: ['Robbie'], origin: 'shared-project' },

  // — even over nadenken —
  { id: 'f21', name: "Foto's introductieweek 2024.zip", ext: 'zip', sizeBytes: 1.42 * 1024 * MB, location: 'OneDrive › Afbeeldingen', days: 790, sharedWith: 0, origin: 'pictures' },
  { id: 'f22', name: 'Cijferoverzicht propedeuse.pdf', ext: 'pdf', sizeBytes: 190 * KB, location: 'OneDrive › Documenten › Studie', days: 540, sharedWith: 0, origin: 'documents' },
  { id: 'f23', name: 'Portfolio jaar 1.pdf', ext: 'pdf', sizeBytes: 38 * MB, location: 'OneDrive › Jaar 1', days: 470, sharedWith: 0, origin: 'documents' },
  { id: 'f24', name: 'Vlog_project_raw_footage.mp4', ext: 'mp4', sizeBytes: 2.3 * 1024 * MB, location: 'OneDrive › Jaar 1 › Project Media', days: 610, sharedWith: 0, origin: 'documents' },
  { id: 'f25', name: 'Aantekeningen Marketing 1.docx', ext: 'docx', sizeBytes: 2.4 * MB, location: 'OneDrive › Jaar 1', days: 650, sharedWith: 0, origin: 'documents' },
];

export const SAMPLE_FILES: CandidateFile[] = RAW.map(({ days, ...f }) => ({
  ...f,
  sizeBytes: Math.round(f.sizeBytes),
  lastUsed: days === null ? null : daysAgo(days),
}));

/** Context-cijfers voor het inzichtscherm. Ook voorbeeldgegevens. */
export const SAMPLE_ACCOUNT = {
  totalFiles: 3184,
  totalBytes: 14.6 * 1024 * 1024 * 1024,
  notOpenedYear: 1270,
  oldDownloads: 212,
  duplicatesOrVersions: 146,
};
