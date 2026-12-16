import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProfileCard } from "@/components/ProfileCard";
import type { Profile } from "@/lib/corpus";

const profile: Profile = {
  name: "Jordan Example",
  headline: "Engineering leader",
  about: "About Jordan.",
  links: [{ label: "Portfolio", url: "https://example.com/j" }],
  blurb: "Ask anything.",
  starterQuestions: [],
  breakItQuestions: [],
};

describe("ProfileCard", () => {
  it("shows initials", () => {
    render(<ProfileCard profile={profile} />);
    expect(screen.getByText("JE")).toBeInTheDocument();
    const headline = screen.getByText("Engineering leader");
    expect(headline.tagName).toBe("P");
    expect(headline.children).toHaveLength(0);
  });

  it("puts the headline's first segment on its own line and joins remaining segments with middle dots", () => {
    render(<ProfileCard profile={{ ...profile, headline: "Product leader | Pricing | Team leadership" }} />);
    const title = screen.getByText("Product leader", { exact: true });
    const detail = screen.getByText("Pricing · Team leadership", { exact: true });
    expect(title.nextElementSibling).toBe(detail);
  });

  it("leaves the blurb and how-it-works link to the chat app", () => {
    render(<ProfileCard profile={profile} />);
    expect(screen.queryByText(profile.blurb)).toBeNull();
    expect(screen.queryByRole("link", { name: /how this works/i })).toBeNull();
  });
});

describe("ProfileCard link safety", () => {
  it("renders non-http links as plain text without an href", () => {
    render(
      <ProfileCard
        profile={{
          ...profile,
          links: [
            { label: "Evil", url: "javascript:alert(1)" },
            { label: "Good", url: "https://example.com/g" },
          ],
        }}
      />,
    );
    expect(screen.getByText("Evil")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Evil" })).toBeNull();
    expect(screen.getByRole("link", { name: "Good" })).toHaveAttribute("href", "https://example.com/g");
  });
});

describe("ProfileCard photo", () => {
  it("renders an img with alt=name when photoUrl is given", () => {
    render(<ProfileCard profile={profile} photoUrl="/api/photo" />);
    const img = screen.getByRole("img", { name: "Jordan Example" });
    expect(img).toHaveAttribute("src", "/api/photo");
    expect(screen.queryByText("JE")).toBeNull();
  });

  it("shows initials when there is no photoUrl", () => {
    render(<ProfileCard profile={profile} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("JE")).toBeInTheDocument();
  });

  it("falls back to initials when the image fails to load", () => {
    render(<ProfileCard profile={profile} photoUrl="/api/photo" />);
    fireEvent.error(screen.getByRole("img", { name: "Jordan Example" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("JE")).toBeInTheDocument();
  });
});

describe("ProfileCard structure", () => {
  it("has the name as the page heading and About as a labelled section", () => {
    render(<ProfileCard profile={profile} />);
    expect(screen.getByRole("heading", { level: 1, name: "Jordan Example" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "About" })).toBeInTheDocument();
    expect(screen.getByText("About Jordan.")).toBeInTheDocument();
  });

  it("renders the links as a list named by its Links label", () => {
    render(
      <ProfileCard
        profile={{ ...profile, links: [...profile.links, { label: "Writing", url: "https://example.com/w" }] }}
      />,
    );
    const list = screen.getByRole("list", { name: "Links" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Portfolio" })).toHaveAttribute("target", "_blank");
  });

  it("omits the Links label and list when there are no links", () => {
    render(<ProfileCard profile={{ ...profile, links: [] }} />);
    expect(screen.queryByRole("heading", { name: "Links" })).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
  });
});
