import type {
  AnalystProfile,
  AuthSession,
  Employee,
} from "@/src/types/definitions";

export const CURRENT_ANALYST: AnalystProfile = {
  id: "analyst-heitor-claudino",
  name: "Heitor Claudino",
  email: "heitor.claudino@nexo.com.br",
  initials: "HC",
  team: "Suporte N2",
  available: true,
};

export const ANALYSTS: readonly AnalystProfile[] = [CURRENT_ANALYST];

export const ANALYSTS_BY_ID: Record<string, AnalystProfile> =
  Object.fromEntries(ANALYSTS.map((analyst) => [analyst.id, analyst]));

export function findAnalystById(id: string): AnalystProfile | undefined {
  const normalized = id.trim();
  if (!normalized) return undefined;
  return ANALYSTS_BY_ID[normalized];
}

export function getAvailableAnalyst(
  preferredAnalystId?: string,
): AnalystProfile {
  if (preferredAnalystId) {
    const preferred = findAnalystById(preferredAnalystId);
    if (preferred?.available) {
      return preferred;
    }
    if (preferred) {
      return preferred;
    }
  }

  return ANALYSTS.find((analyst) => analyst.available) ?? CURRENT_ANALYST;
}

export const EMPLOYEES: readonly Employee[] = [
  {
    id: "emp-ana-souza",
    name: "Ana Souza",
    firstName: "Ana",
    email: "ana.souza@nexo.com.br",
    initials: "AS",
    department: "Financeiro",
    role: "Analista Financeira Sênior",
    os: "Windows 11",
    online: true,
    avatarBg: "#DCE9F7",
    avatarText: "#0062C4",
    pronounArticle: "da",
  },
  {
    id: "emp-carla-mendes",
    name: "Carla Mendes",
    firstName: "Carla",
    email: "carla.mendes@nexo.com.br",
    initials: "CM",
    department: "Controladoria",
    role: "Especialista Contábil",
    os: "Windows 11",
    online: true,
    avatarBg: "#F6E3D3",
    avatarText: "#9A4A12",
    pronounArticle: "da",
  },
  {
    id: "emp-bruno-tavares",
    name: "Bruno Tavares",
    firstName: "Bruno",
    email: "bruno.tavares@nexo.com.br",
    initials: "BT",
    department: "Operações",
    role: "Coordenador de Logística",
    os: "Windows 10",
    online: false,
    avatarBg: "#E6E1F7",
    avatarText: "#5B3FC4",
    pronounArticle: "do",
  },
  {
    id: "emp-diego-ramos",
    name: "Diego Ramos",
    firstName: "Diego",
    email: "diego.ramos@nexo.com.br",
    initials: "DR",
    department: "Engenharia",
    role: "Desenvolvedor Back-end",
    os: "macOS",
    online: true,
    avatarBg: "#DDF0E6",
    avatarText: "#1E7A4C",
    pronounArticle: "do",
  },
  {
    id: "emp-elisa-prado",
    name: "Elisa Prado",
    firstName: "Elisa",
    email: "elisa.prado@nexo.com.br",
    initials: "EP",
    department: "Comercial",
    role: "Executiva de Contas",
    os: "Windows 11",
    online: false,
    avatarBg: "#F7E1E6",
    avatarText: "#A3324F",
    pronounArticle: "da",
  },
  {
    id: "emp-fabio-nunes",
    name: "Fábio Nunes",
    firstName: "Fábio",
    email: "fabio.nunes@nexo.com.br",
    initials: "FN",
    department: "Marketing",
    role: "Designer de Produto",
    os: "macOS",
    online: false,
    avatarBg: "#E5E8EC",
    avatarText: "#3D4656",
    pronounArticle: "do",
  },
  {
    id: "emp-gabriela-rocha",
    name: "Gabriela Rocha",
    firstName: "Gabriela",
    email: "gabriela.rocha@nexo.com.br",
    initials: "GR",
    department: "Pessoas & Cultura",
    role: "Analista de RH",
    os: "Windows 11",
    online: false,
    avatarBg: "#FBEFD0",
    avatarText: "#8A6100",
    pronounArticle: "da",
  },
];

export const EMPLOYEES_BY_ID: Record<string, Employee> = Object.fromEntries(
  EMPLOYEES.map((employee) => [employee.id, employee]),
);

export function findEmployeeByEmail(email: string): Employee | undefined {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return undefined;
  return EMPLOYEES.find(
    (employee) => employee.email.toLowerCase() === normalized,
  );
}

export function findAccountByEmail(email: string): AuthSession | undefined {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return undefined;

  const employee = findEmployeeByEmail(normalized);
  if (employee) {
    return { role: "employee", employee };
  }

  const analyst = ANALYSTS.find(
    (item) => item.email.toLowerCase() === normalized,
  );
  if (analyst) {
    return { role: "analyst", analyst };
  }

  return undefined;
}

export function findAccountById(id: string): AuthSession | undefined {
  if (!id) return undefined;

  const analyst = findAnalystById(id);
  if (analyst) {
    return { role: "analyst", analyst };
  }

  const employee = EMPLOYEES_BY_ID[id];
  if (employee) {
    return { role: "employee", employee };
  }

  return undefined;
}
