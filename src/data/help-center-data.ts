import type { HelpCenterArticle } from "@/src/types/definitions";

export const HELP_CENTER_ARTICLES: readonly HelpCenterArticle[] = [
  {
    id: "kb-001",
    slug: "vpn-erro-809",
    title: "VPN com erro 809",
    category: "Rede e VPN",
    content:
      "VPN com erro 809: reinstale o cliente de VPN pelo portal de softwares e reinicie o computador. Vale apenas para Windows 10; no Windows 11, abra um chamado.",
    tags: ["vpn", "erro 809", "windows 10", "windows 11", "rede"],
    updatedAt: "18 out",
  },
  {
    id: "kb-002",
    slug: "horario-service-desk",
    title: "Horário do service desk",
    category: "Outros",
    content:
      "Horário do service desk: de segunda a sexta, das 8h às 18h. Chamados críticos têm plantão 24 horas.",
    tags: ["horário", "plantão", "crítico", "atendimento", "sla"],
    updatedAt: "10 out",
  },
  {
    id: "kb-003",
    slug: "troca-senha-rede",
    title: "Troca de senha da rede corporativa",
    category: "Acesso",
    content:
      "Para redefinir sua senha de rede, acesse portal.nexo.com.br/senha ou pressione Ctrl+Alt+Del com a VPN conectada. A senha expira a cada 90 dias e exige no mínimo 12 caracteres.",
    tags: ["senha", "rede", "login", "expirada", "acesso"],
    updatedAt: "05 out",
  },
  {
    id: "kb-004",
    slug: "wifi-corporativo-nexo-corp",
    title: "Conexão ao Wi-Fi corporativo (Nexo-Corp)",
    category: "Rede e VPN",
    content:
      "Selecione a rede Nexo-Corp e entre com seu e-mail corporativo e senha da rede. Para visitantes ou salas de treinamento, solicite um voucher temporário no chat ou na recepção.",
    tags: ["wi-fi", "nexo-corp", "rede", "visitante", "voucher"],
    updatedAt: "12 out",
  },
  {
    id: "kb-005",
    slug: "acesso-ao-sap",
    title: "Solicitação de acesso ao SAP",
    category: "Acesso",
    content:
      "Acessos ao SAP (módulos FI, CO ou MM) exigem aprovação prévia do gestor direto. Abra uma requisição (REQ) informando o módulo desejado, o perfil de referência e o centro de custo.",
    tags: ["sap", "acesso", "aprovação", "requisição"],
    updatedAt: "14 out",
  },
  {
    id: "kb-006",
    slug: "notebook-lento-pos-atualizacao",
    title: "Notebook lento após atualização do Windows",
    category: "Hardware",
    content:
      "Reinicie o equipamento duas vezes após grandes atualizações e execute o Diagnóstico Nexo no menu Iniciar. Se a lentidão continuar após 2 horas, abra um incidente para análise do Suporte N2.",
    tags: ["notebook", "lento", "windows", "atualização", "hardware"],
    updatedAt: "15 out",
  },
  {
    id: "kb-007",
    slug: "outlook-nao-sincroniza-celular",
    title: "Outlook não sincroniza no celular",
    category: "E-mail",
    content:
      "Remova a conta corporativa nas configurações do app Outlook, confirme se o Microsoft Authenticator está atualizado e adicione novamente seu e-mail @nexo.com.br.",
    tags: ["outlook", "celular", "sincronização", "e-mail", "authenticator"],
    updatedAt: "29 set",
  },
  {
    id: "kb-008",
    slug: "solicitacao-perifericos-home-office",
    title: "Periféricos e segundo monitor para home office",
    category: "Hardware",
    content:
      "Monitores adicionais, teclados e headsets podem ser solicitados via requisição (REQ) com aprovação do gestor. O prazo de atendimento para prioridade baixa é de até 5 dias úteis.",
    tags: [
      "monitor",
      "home office",
      "periféricos",
      "requisição",
      "equipamento",
    ],
    updatedAt: "01 out",
  },
  {
    id: "kb-009",
    slug: "assuntos-fora-escopo-ti",
    title: "Assuntos de RH, financeiro e facilities",
    category: "Outros",
    content:
      "O service desk de TI atende apenas demandas de tecnologia. Para dúvidas de RH (férias, folha, benefícios), procure o portal Pessoas; para reembolsos, acione o Financeiro; para manutenção predial, acione Facilities.",
    tags: ["escopo", "rh", "financeiro", "facilities", "redirecionamento"],
    updatedAt: "16 out",
  },
];
