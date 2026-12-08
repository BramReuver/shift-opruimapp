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
  { id: 'f01', name: 'Download (3).pdf', ext: 'pdf', sizeBytes: 1.8 * MB, location: 'OneDrive › Downloads', days: 400, sharedWith: 0, origin: 'downloads' },
  { id: 'f02', name: 'Schermafbeelding 2025-10-02 154410.png', ext: 'png', sizeBytes: 1.1 * MB, location: 'OneDrive › Afbeeldingen › Schermafbeeldingen', days: 430, sharedWith: 0, origin: 'screenshots' },
  { id: 'f03', name: 'VSCodeUserSetup-x64-1.93.1.exe', ext: 'exe', sizeBytes: 96 * MB, location: 'OneDrive › Downloads', days: 410, sharedWith: 0, origin: 'downloads' },
  { id: 'f04', name: 'brightspace_export (2).zip', ext: 'zip', sizeBytes: 48 * MB, location: 'OneDrive › Downloads', days: 330, sharedWith: 0, origin: 'downloads' },
  { id: 'f05', name: 'Document1.docx', ext: 'docx', sizeBytes: 18 * KB, location: 'OneDrive › Documenten', days: 260, sharedWith: 0, origin: 'documents' },

  // — oude versies & kopieën —
  { id: 'f06', name: 'Scriptie_def_v6.docx', ext: 'docx', sizeBytes: 2.1 * MB, location: 'OneDrive › Jaar 3 › Scriptie', days: 120, sharedWith: 0, origin: 'documents' },
  { id: 'f07', name: 'Scriptie_def_v7.docx', ext: 'docx', sizeBytes: 2.3 * MB, location: 'OneDrive › Jaar 3 › Scriptie', days: 95, sharedWith: 0, origin: 'documents' },
  { id: 'f08', name: 'Kopie van kopie.xlsx', ext: 'xlsx', sizeBytes: 310 * KB, location: 'OneDrive › Jaar 1 › Stage-oriëntatie', days: 520, sharedWith: 0, origin: 'documents' },
  { id: 'f09', name: 'Presentatie projectweek - kopie.pptx', ext: 'pptx', sizeBytes: 24 * MB, location: 'OneDrive › Jaar 2 › Projectweek', days: 380, sharedWith: 0, origin: 'documents' },

  // — gedeeld met anderen —
  { id: 'f10', name: 'Interview_respondent3_ruw.m4a', ext: 'm4a', sizeBytes: 64 * MB, location: 'OneDrive › Minor Communicatie › Interviews', days: 75, sharedWith: 3, sharedNames: ['Pèpe', 'Robbie', 'Sanne'], origin: 'shared-project' },
  { id: 'f11', name: 'Projectgroep 4 – planning blok 1.xlsx', ext: 'xlsx', sizeBytes: 140 * KB, location: 'OneDrive › Minor Communicatie', days: 120, sharedWith: 4, sharedNames: ['Pèpe', 'Robbie', 'Sanne', 'Daan'], origin: 'shared-project' },
  { id: 'f12', name: 'Poster concept_bewerkbaar.psd', ext: 'psd', sizeBytes: 212 * MB, location: 'OneDrive › Jaar 1 › Project Branding', days: 430, sharedWith: 2, sharedNames: ['Lotte', 'Mehmet'], origin: 'shared-project' },

  // — even over nadenken —
  { id: 'f13', name: "Foto's introductieweek 2024.zip", ext: 'zip', sizeBytes: 1.42 * 1024 * MB, location: 'OneDrive › Afbeeldingen', days: 790, sharedWith: 0, origin: 'pictures' },
  { id: 'f14', name: 'Cijferoverzicht propedeuse.pdf', ext: 'pdf', sizeBytes: 190 * KB, location: 'OneDrive › Documenten › Studie', days: 540, sharedWith: 0, origin: 'documents' },
  { id: 'f15', name: 'Aantekeningen Marketing 1.docx', ext: 'docx', sizeBytes: 2.4 * MB, location: 'OneDrive › Jaar 1', days: 650, sharedWith: 0, origin: 'documents' },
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
