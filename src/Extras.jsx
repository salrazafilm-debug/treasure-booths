import React from "react";
import { Mail, Sparkles, PenLine, Images, Monitor, Printer } from "lucide-react";
import "./extras.css";

const animatedPrice = 40;
const letterPrice = 75;
const priceLabel = (amount) => `+$${amount}`;

export function extraTotal(d) {
  return (d.animated ? animatedPrice : 0) + (d.letter ? letterPrice : 0);
}

const options = [
  [
    "animated",
    Sparkles,
    "Animated welcome",
    "Bring your personalized welcome screen to life.",
    priceLabel(animatedPrice),
  ],
  [
    "letter",
    PenLine,
    "Guest letters",
    "Guests write and sign a custom digital letter. See it in your private gallery!",
    priceLabel(letterPrice),
  ],
];
export function track(event) {
  if (typeof window !== "undefined")
    (window.dataLayer ??= []).push({ event: "booth_" + event });
}
export function details(d) {
  const picks = [
    d.animated && `Animated welcome (${priceLabel(animatedPrice)})`,
    d.letter && `Guest letters (${priceLabel(letterPrice)})`,
  ].filter(Boolean);
  return [
    picks.length ? "Extra Treasures — " + picks.join(" · ") : "",
    d.style && "Inspiration — " + d.style,
    d.theme?.trim() && "Theme — " + d.theme.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}
export default function Extras({ d, set, choice }) {
  return (
    <fieldset
      className="bk-group xt"
      id="extra-treasures"
      style={{ scrollMarginTop: "120px" }}
    >
      <legend>
        Extra Treasures{" "}
      </legend>
      <div className="xt-list">
        <Included Icon={Images} title="Digital guestbook">
          Download your event photos, photo prints, and any selected digital add-ons from your private gallery.
        </Included>
        <Included Icon={Mail} title="Digital invitation">
          Send guests a custom card to tell the photo booth is coming!
        </Included>
        <Included Icon={Monitor} title="Custom welcome screen">
          A welcome screen designed for your celebration.
        </Included>
        {choice === "prints" && (
          <Included Icon={Printer} title="Custom photo print layout">
            A photo print layout designed for your event.
          </Included>
        )}
        {options.map(([key, Icon, title, desc, price]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={!!d[key]}
              onChange={(e) => {
                set(key, e.target.checked);
                track(key + (e.target.checked ? "_on" : "_off"));
              }}
            />
            <Icon size={19} />
            <span>
              {title}
              <small>{desc}</small>
            </span>
            <b>{price}</b>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Included({ Icon, title, children }) {
  return (
    <div className="xt-included">
      <Icon size={19} aria-hidden="true" />
      <span><span>{title}</span><small>{children}</small></span>
      <b>FREE</b>
    </div>
  );
}

const prints = [
  ["Wedding", 149, 653],
  ["Graduation", 775, 1216],
  ["Happy Birthday", 1337, 1768],
];
export function Print({ index }) {
  const [name, x, r] = prints[index];
  return (
    <span
      className="kept-print"
      role="img"
      aria-label={name + " photo strip"}
      style={{
        "--print-ratio": r - x + "/976",
        backgroundImage: "url(" + import.meta.env.BASE_URL + "prints.webp)",
        backgroundSize:
          (2000 / (r - x)) * 100 + "% " + (1414 / 976) * 100 + "%",
        backgroundPosition:
          (x / (2000 - r + x)) * 100 + "% " + (199 / (1414 - 976)) * 100 + "%",
      }}
    />
  );
}
export function Portfolio() {
  return (
    <section id="prints" aria-labelledby="prints-title">
      <div className="prints-heading">
        <h2 id="prints-title">Custom photo prints for all your parties and events!</h2>
        <p className="print-inclusion">FREE print layout for your event <small>Included with Prints bookings</small></p>
      </div>
      <div className="keepsakes">
        {prints.map(([name], index) => <Print key={name} index={index} />)}
      </div>
    </section>
  );
}

export function Guestbook() {
  return (
    <section className="guestbook-feature" aria-labelledby="guestbook-title">
      <div className="guestbook-letter" aria-hidden="true">
        <span>♡</span>
        <p>Here’s to a night we’ll always talk about.</p>
        <small>With love, your guests</small>
      </div>
      <div>
        <h2 id="guestbook-title">A little note to keep</h2>
        <p>
          Guests write and sign their own digital letters at the booth. Find them in your private gallery.
        </p>
        <a href="#extra-treasures" className="text-link">
          See Extra Treasures →
        </a>
      </div>
    </section>
  );
}
