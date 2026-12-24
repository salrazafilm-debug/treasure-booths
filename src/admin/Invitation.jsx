import React, { useRef, useState } from "react";

export default function Invitation({ booking }) {
  const dialog = useRef(null),
    canvas = useRef(null);
  const [title, rename] = useState(booking.event_type || "Our celebration");
  const [line, change] = useState("Come strike a pose with us!");
  const [tone, tint] = useState("#600e27");
  function draw() {
    const c = canvas.current.getContext("2d");
    const bg = c.createRadialGradient(540, 640, 20, 540, 640, 1000);
    bg.addColorStop(0, tone);
    bg.addColorStop(1, "#210d17");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, 1350);
    c.strokeStyle = "#efc684";
    c.lineWidth = 3;
    for (const m of [50, 66]) {
      c.beginPath();
      c.roundRect(m, m, 1080 - 2 * m, 1350 - 2 * m, 460 - m);
      c.stroke();
    }
    c.textAlign = "center";
    function text(str, y, font, color = "#fff3d9") {
      c.fillStyle = color;
      c.font = font;
      c.fillText(str, 540, y, 860);
    }
    text("T R E A S U R E   B O O T H S", 304, "bold 34px Georgia");
    text("✦", 420, "70px Georgia", "#efc684");
    text(title, 601, "italic 112px Georgia");
    const date =
      booking.event_date && new Date(booking.event_date + "T12:00:00");
    if (date)
      text(
        date.toLocaleDateString("en-US", { dateStyle: "long" }),
        707,
        "48px Georgia",
        "#efc684",
      );
    text("A photo booth awaits you", 886, "italic 56px Georgia");
    text(line, 974, "38px Georgia");
    text("♡", 1120, "76px Georgia", "#efc684");
  }
  React.useEffect(draw, [title, line, tone, booking.event_date]);
  return (
    <>
      <button type="button" onClick={() => dialog.current.showModal()}>
        Create invitation
      </button>
      <dialog
        ref={dialog}
        style={{
          margin: "auto",
          borderRadius: 20,
          padding: 20,
          width: "min(420px,94vw)",
          maxHeight: "92dvh",
          color: "#540f20",
        }}
      >
        <canvas
          width="1080"
          height="1350"
          ref={canvas}
          style={{
            display: "block",
            height: "min(44dvh,80vw)",
            margin: "auto",
          }}
        />
        <label>
          Celebration
          <input
            value={title}
            maxLength={42}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <label>
          Message
          <input
            value={line}
            maxLength={55}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <label>
          Color
          <input
            type="color"
            value={tone}
            onChange={(e) => tint(e.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            draw();
            const a = document.createElement("a");
            a.download = "Treasure-Booths-invitation.png";
            a.href = canvas.current.toDataURL();
            a.click();
          }}
        >
          Download invitation
        </button>
        <button type="button" onClick={() => dialog.current.close()}>
          Close
        </button>
      </dialog>
    </>
  );
}
