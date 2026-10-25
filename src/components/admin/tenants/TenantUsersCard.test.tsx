import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TenantUsersCard } from "./TenantUsersCard";
import * as tenantUsers from "@/services/tenantUsers";

jest.mock("@/services/tenantUsers");

const services = tenantUsers as jest.Mocked<typeof tenantUsers>;

const maria = {
  id: "u1",
  name: "Maria",
  email: "maria@clinica.com",
  is_active: true,
  must_change_password: false,
  last_login_at: null,
  created_at: null,
};

describe("TenantUsersCard", () => {
  it("creates a portal user and reveals the temporary password once", async () => {
    services.listTenantUsers.mockResolvedValue({ ok: true, data: [] });
    services.createTenantUser.mockResolvedValue({
      ok: true,
      data: { ...maria, must_change_password: true, temporary_password: "Xk9pq2Lmab3d" },
    });

    render(<TenantUsersCard tenantId="clinica" />);
    expect(await screen.findByText("Nenhum acesso criado para este tenant.")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Nome"), { target: { value: "Maria" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail do cliente"), { target: { value: "maria@clinica.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar acesso" }));

    expect(await screen.findByText("Xk9pq2Lmab3d")).toBeInTheDocument();
    expect(services.createTenantUser).toHaveBeenCalledWith("clinica", "Maria", "maria@clinica.com");
    expect(screen.getByText("(aguardando 1º acesso)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fechar aviso de senha temporária" }));
    expect(screen.queryByText("Xk9pq2Lmab3d")).not.toBeInTheDocument();
  });

  it("validates the form before calling the backend", async () => {
    services.listTenantUsers.mockResolvedValue({ ok: true, data: [] });

    render(<TenantUsersCard tenantId="clinica" />);
    fireEvent.click(await screen.findByRole("button", { name: "Criar acesso" }));

    expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();
    expect(services.createTenantUser).not.toHaveBeenCalled();
  });

  it("shows backend errors such as duplicated e-mail", async () => {
    services.listTenantUsers.mockResolvedValue({ ok: true, data: [] });
    services.createTenantUser.mockResolvedValue({ ok: false, status: 409, message: "E-mail já cadastrado." });

    render(<TenantUsersCard tenantId="clinica" />);
    fireEvent.change(await screen.findByPlaceholderText("Nome"), { target: { value: "Maria" } });
    fireEvent.change(screen.getByPlaceholderText("E-mail do cliente"), { target: { value: "maria@clinica.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar acesso" }));

    expect(await screen.findByText("E-mail já cadastrado.")).toBeInTheDocument();
  });

  it("deactivates and deletes a user after confirmation", async () => {
    services.listTenantUsers.mockResolvedValue({ ok: true, data: [maria] });
    services.updateTenantUser.mockResolvedValue({ ok: true, data: { ...maria, is_active: false } });
    services.deleteTenantUser.mockResolvedValue({ ok: true, data: null });

    render(<TenantUsersCard tenantId="clinica" />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Ativo" }));
    expect(await screen.findByText("(inativo)")).toBeInTheDocument();
    expect(services.updateTenantUser).toHaveBeenCalledWith("clinica", "u1", { is_active: false });

    fireEvent.click(screen.getByRole("button", { name: "Excluir acesso de maria@clinica.com" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    await waitFor(() => expect(screen.queryByText("maria@clinica.com")).not.toBeInTheDocument());
  });
});
