import { fireEvent, renderWithTheme, screen, waitFor, within } from "@/test-utils";
import AccountMenu from "../AccountMenu";
import AuthProvider from "../AuthProvider";

// The account menu's Edit profile: picture, colors, password and Log out moved there from the menu.

function mockApi(photos: Record<string, number> = {}) {
  const calls: string[] = [];
  global.fetch = jest.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const path = String(url);
    calls.push(`${init?.method ?? "GET"} ${path}${init?.body ? ` ${init.body}` : ""}`);
    const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response;
    if (path === "/api/auth/me") return json({ user: { email: "ethan@x.co", manager: "Ethan" } });
    if (path === "/api/photos") return json({ photos });
    if (path === "/api/auth/password") {
      const { current } = JSON.parse(String(init?.body));
      return current === "pw12"
        ? json({ user: { email: "ethan@x.co", manager: "Ethan" } })
        : json({ error: "Your current password isn't right." }, false);
    }
    if (path === "/api/auth/logout") return json({ user: null });
    return json({});
  }) as jest.Mock;
  return calls;
}

const renderMenu = () =>
  renderWithTheme(
    <AuthProvider>
      <AccountMenu compact links={[]} />
    </AuthProvider>,
  );

async function openProfile() {
  fireEvent.click(await screen.findByRole("button", { name: "Account menu for Ethan" }));
  const menu = within(await screen.findByRole("menu"));
  fireEvent.click(menu.getByRole("menuitem", { name: "Edit profile" }));
  return within(await screen.findByRole("dialog", { name: "Edit profile" }));
}

describe("Edit profile", () => {
  beforeEach(() => localStorage.clear());

  it("is in the account menu, which no longer has Log out, sounds or isaiahofalt.com", async () => {
    mockApi();
    renderMenu();
    fireEvent.click(await screen.findByRole("button", { name: "Account menu for Ethan" }));
    const menu = within(await screen.findByRole("menu"));
    expect(menu.getByRole("menuitem", { name: "Edit profile" })).toBeInTheDocument();
    expect(menu.queryByText("Log out")).not.toBeInTheDocument();
    expect(menu.queryByText(/sounds/i)).not.toBeInTheDocument();
    expect(menu.queryByText(/isaiahofalt/i)).not.toBeInTheDocument();
  });

  it("has the picture upload, the colors, the password and Log out", async () => {
    const calls = mockApi();
    renderMenu();
    const dialog = await openProfile();
    expect(dialog.getByRole("button", { name: "Upload a picture" })).toBeInTheDocument();
    // No picture of your own yet, so nothing to remove.
    expect(dialog.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
    expect(dialog.getByRole("radio", { name: /Match my phone/ })).toBeInTheDocument();
    expect(dialog.getByRole("radio", { name: /^Night game/ })).toBeInTheDocument();
    expect(dialog.getByRole("button", { name: "Reset password" })).toBeInTheDocument();

    fireEvent.click(dialog.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(calls).toContainEqual(expect.stringMatching(/^POST \/api\/auth\/logout/)));
  });

  it("offers to remove a picture you've put up", async () => {
    mockApi({ Ethan: 5 });
    renderMenu();
    const dialog = await openProfile();
    expect(await dialog.findByRole("button", { name: "Remove" })).toBeInTheDocument();
  });

  it("picks a colorway", async () => {
    mockApi();
    renderMenu();
    const dialog = await openProfile();
    fireEvent.click(dialog.getByRole("radio", { name: /Turf/ }));
    await waitFor(() => expect(document.documentElement.getAttribute("data-mui-color-scheme")).toBe("turf"));
    expect(dialog.getByRole("radio", { name: /Turf/ })).toHaveAttribute("aria-checked", "true");
  });

  it("downloads the NFL teams only when asked, and lays a team's colors over the page", async () => {
    mockApi();
    renderMenu();
    let dialog = await openProfile();
    expect(dialog.queryByRole("radiogroup", { name: "NFL team colors" })).not.toBeInTheDocument();
    fireEvent.click(dialog.getByRole("button", { name: "NFL teams" }));
    const teams = within(await dialog.findByRole("radiogroup", { name: "NFL team colors" }));
    expect(teams.getAllByRole("radio")).toHaveLength(32);
    fireEvent.click(teams.getByRole("radio", { name: "Chiefs dark" }));
    await waitFor(() => expect(document.documentElement.dataset.ffTeam).toBe("kc-dark"));
    expect(document.getElementById("ff-team-colors")?.textContent).toContain('html[data-ff-team="kc-dark"]');
    expect(localStorage.getItem("mui-mode")).toBe("dark");
    expect(teams.getByRole("radio", { name: "Chiefs dark" })).toHaveAttribute("aria-checked", "true");

    // Back to one of the league's: the team's colors come off.
    fireEvent.click(dialog.getByRole("radio", { name: /^Daylight/ }));
    await waitFor(() => expect(document.documentElement.dataset.ffTeam).toBeUndefined());
    expect(document.getElementById("ff-team-colors")).toBeNull();
    expect(localStorage.getItem("ff-team-colorway")).toBeNull();
    dialog = within(screen.getByRole("dialog", { name: "Edit profile" }));
    expect(dialog.getByRole("radio", { name: /^Daylight/ })).toHaveAttribute("aria-checked", "true");
  });

  it("changes the password with the current one", async () => {
    const calls = mockApi();
    renderMenu();
    const dialog = await openProfile();
    fireEvent.click(dialog.getByRole("button", { name: "Reset password" }));
    fireEvent.change(dialog.getByLabelText(/Current password/), { target: { value: "wrong" } });
    fireEvent.change(dialog.getByLabelText(/New password/), { target: { value: "newpw" } });
    fireEvent.click(dialog.getByRole("button", { name: "Set new password" }));
    expect(await dialog.findByText("Your current password isn't right.")).toBeInTheDocument();

    fireEvent.change(dialog.getByLabelText(/Current password/), { target: { value: "pw12" } });
    fireEvent.click(dialog.getByRole("button", { name: "Set new password" }));
    expect(await dialog.findByText(/Your password is changed/)).toBeInTheDocument();
    expect(calls).toContain(`POST /api/auth/password ${JSON.stringify({ current: "pw12", password: "newpw" })}`);
  });
});
