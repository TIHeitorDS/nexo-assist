import TicketCard from "@/src/components/ticket-card";
import type {
  TicketDraftData,
  TicketUpdateDraftData,
} from "@/src/types/definitions";
import { fireEvent, render, screen } from "@testing-library/react";

const SAMPLE_DRAFT: TicketDraftData = {
  draftCode: "Rascunho · INC",
  type: "INC",
  title: "VPN não conecta no Windows 11",
  description: "Erro 809 ao iniciar VPN antes de reunião com cliente.",
  category: "Rede e VPN",
  priority: "high",
  affected: "self",
  affectedLabel: "Somente você",
  slaNote: "resposta em até 4 horas úteis",
};

const SAMPLE_REOPEN_DRAFT: TicketUpdateDraftData = {
  ticketCode: "INC-20150",
  type: "INC",
  typeLabel: "Incidente",
  title: "Senha do SAP bloqueada",
  category: "Acesso",
  isReopen: true,
  currentStatusLabel: "Resolvido há 4 dias",
  nextStatusLabel: "Aguardando analista",
  additionalInfo: "A senha voltou a bloquear ao acessar o módulo FI.",
  currentPriority: "medium",
  priority: "medium",
  priorityChanged: false,
  priorityLabel: "prioridade média",
  priorityReason: null,
  currentAffected: "self",
  affected: "self",
  affectedLabel: "Só a solicitante",
  affectedChanged: false,
  slaLabel: "3 dias úteis",
  slaNote: "resposta em até 3 dias úteis",
  slaBusinessHoursOnly: true,
};

describe("ticket card draft confirmation", () => {
  it("renders all required draft fields and triggers confirm, edit, and cancel actions", () => {
    const onConfirm = jest.fn();
    const onEdit = jest.fn();
    const onCancel = jest.fn();

    render(
      <TicketCard
        draft={SAMPLE_DRAFT}
        draftState="pending"
        onConfirm={onConfirm}
        onEdit={onEdit}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByText("Rascunho · INC")).toBeInTheDocument();
    expect(screen.getByText("Aguardando confirmação")).toBeInTheDocument();
    expect(
      screen.getByText("VPN não conecta no Windows 11"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Erro 809 ao iniciar VPN antes de reunião com cliente.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("INC · Rede e VPN")).toBeInTheDocument();
    expect(screen.getByText("Alta")).toBeInTheDocument();
    expect(screen.getByText("Somente você")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /confirmar/i }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /cancelar/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    const editInput = screen.getByLabelText(
      /o que deseja alterar no rascunho/i,
    );
    fireEvent.change(editInput, {
      target: { value: "Afeta minha equipe inteira" },
    });
    fireEvent.click(screen.getByRole("button", { name: /enviar ajuste/i }));

    expect(onEdit).toHaveBeenCalledWith("Afeta minha equipe inteira");
  });

  it("renders reopen update draft with status transition and reason", () => {
    render(<TicketCard updateDraft={SAMPLE_REOPEN_DRAFT} draftState="pending" />);

    expect(screen.getByText("Reabertura de chamado")).toBeInTheDocument();
    expect(screen.getByText("INC-20150")).toBeInTheDocument();
    expect(screen.getByText("Motivo da reabertura")).toBeInTheDocument();
    expect(
      screen.getByText("A senha voltou a bloquear ao acessar o módulo FI."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Resolvido há 4 dias → Aguardando analista"),
    ).toBeInTheDocument();
  });

  it("hides confirmation buttons once the draft is no longer pending", () => {
    render(<TicketCard draft={SAMPLE_DRAFT} draftState="confirmed" />);

    expect(screen.getByText("Confirmado")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /confirmar/i }),
    ).not.toBeInTheDocument();
  });
});
