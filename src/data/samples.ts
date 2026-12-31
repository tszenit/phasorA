import type { Lang } from "../store/types";

/** Invented results, to try the exams screen without a real report. The name is there to show that it gets removed. */
export const SAMPLE_BLOOD: Record<Lang, string> = {
  es: `INFORME DE EJEMPLO, VALORES INVENTADOS
Paciente: Persona De Ejemplo   RUT: 11.111.111-1
Edad: 46 años   Sexo: F

HEMOGRAMA
Hemoglobina            10,9  g/dL     12,0 - 16,0
Hematocrito            34    %        36 - 46
VCM                    74    fL       80 - 100
Leucocitos             7.200 /uL      4.000 - 10.000
Plaquetas              412.000 /uL    150.000 - 400.000

BIOQUÍMICA
Glucosa en ayunas      96    mg/dL    70 - 100
Creatinina             0,8   mg/dL    0,5 - 1,1
Ferritina              7     ng/mL    15 - 150
Proteína C reactiva    2,1   mg/L     < 5,0
TSH                    2,3   uUI/mL   0,4 - 4,0`,
  en: `EXAMPLE REPORT, INVENTED VALUES
Patient: Example Person   DOB: 01/01/1980
Age: 46   Sex: F

BLOOD COUNT
Haemoglobin            10.9  g/dL     12.0 - 16.0
Haematocrit            34    %        36 - 46
MCV                    74    fL       80 - 100
White cells            7200  /uL      4000 - 10000
Platelets              412000 /uL     150000 - 400000

CHEMISTRY
Fasting glucose        96    mg/dL    70 - 100
Creatinine             0.8   mg/dL    0.5 - 1.1
Ferritin               7     ng/mL    15 - 150
C-reactive protein     2.1   mg/L     < 5.0
TSH                    2.3   uIU/mL   0.4 - 4.0`,
  de: `BEISPIELBEFUND, ERFUNDENE WERTE
Patient: Beispiel Person   Geb.: 01.01.1980
Alter: 46   Geschlecht: w

BLUTBILD
Hämoglobin             10,9  g/dL     12,0 - 16,0
Hämatokrit             34    %        36 - 46
MCV                    74    fL       80 - 100
Leukozyten             7.200 /uL      4.000 - 10.000
Thrombozyten           412.000 /uL    150.000 - 400.000

KLINISCHE CHEMIE
Nüchternglukose        96    mg/dL    70 - 100
Kreatinin              0,8   mg/dL    0,5 - 1,1
Ferritin               7     ng/mL    15 - 150
C-reaktives Protein    2,1   mg/L     < 5,0
TSH                    2,3   uIU/mL   0,4 - 4,0`,
};
