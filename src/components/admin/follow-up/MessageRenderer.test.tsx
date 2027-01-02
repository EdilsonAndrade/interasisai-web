import { render, screen } from "@testing-library/react";
import { MessageRenderer } from "./MessageRenderer";

jest.mock("react-markdown", () => ({ __esModule: true, default: ({ children }: { children: string }) => children }));
jest.mock("rehype-sanitize", () => ({ __esModule: true, default: () => undefined }));

const message = { role: "ai" as const, content: "Olá", created_at: "2027-01-15T12:00:00Z" };

describe("MessageRenderer", () => {
  it("marks a message refused by Meta for payment", () => {
    render(<MessageRenderer message={{ ...message, delivery_status: "payment_failed" }} />);

    expect(screen.getByText(/Não entregue/)).toBeInTheDocument();
  });

  it("does not mark the other messages", () => {
    render(<MessageRenderer message={message} />);

    expect(screen.queryByText(/Não entregue/)).not.toBeInTheDocument();
  });
});
