import { render } from "@testing-library/react";
import ShareLanding from "../ShareLanding";

describe("ShareLanding", () => {
  it("turns a share page's address into the site's link to the item, keeping any query", () => {
    window.history.replaceState(null, "", "/s/news/week-15-recap.html?ref=text");
    render(<ShareLanding hash="#news/week-15-recap" />);
    expect(window.location.pathname).toBe("/");
    expect(window.location.search).toBe("?ref=text");
    expect(window.location.hash).toBe("#news/week-15-recap");
  });
});
