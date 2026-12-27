import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import type { Scene } from "@babylonjs/core/scene";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
export const rgb = (c: string) => Color3.FromHexString("#" + c);
export function texture(
  scene: Scene,
  name: string,
  n: number,
  paint: (g: CanvasRenderingContext2D) => void,
  alpha = false,
) {
  const tex = new DynamicTexture(name, n, scene, true);
  paint(tex.getContext() as CanvasRenderingContext2D);
  tex.hasAlpha = alpha;
  tex.update();
  return tex;
}
export function stone(scene: Scene, wood = false) {
  return texture(scene, "Patina", 512, (g) => {
    g.fillStyle = wood ? "#995e38" : "#ada38f";
    g.fillRect(0, 0, 512, 512);
    const h = wood ? 32 : 64;
    for (let y = 0; y < 512; y += h)
      for (let x = y % (2 * h) ? -64 : 0; x < 512; x += 128) {
        g.fillStyle = "rgba(45,28,14," + Math.random() * 0.31 + ")";
        g.fillRect(x, y, 128, h);
        g.strokeStyle = "#44372c";
        g.lineWidth = 2;
        g.strokeRect(x, y, 128, h);
        g.strokeStyle = "#deb98988";
        g.lineWidth = 1;
        g.strokeRect(x + 2, y + 2, 124, h - 4);
        for (let i = 0; i < 7; i++) {
          g.fillStyle = "rgba(70,52,33," + Math.random() * 0.21 + ")";
          g.beginPath();
          g.ellipse(
            x + Math.random() * 128,
            y + Math.random() * h,
            Math.random() * 32,
            Math.random() * (wood ? 1 : 9),
            0,
            0,
            Math.PI * 2,
          );
          g.fill();
        }
      }
    const data = g.getImageData(0, 0, 512, 512);
    for (let i = 0; i < data.data.length; i += 4) {
      const n = (Math.random() - 0.49) * 54;
      for (let j = 0; j < 3; j++) data.data[i + j] += n;
    }
    g.putImageData(data, 0, 0);
  });
}
export function icon(scene: Scene, index: number) {
  const m = new StandardMaterial("Sanctuary relief", scene);
  m.emissiveColor = rgb("6b482a");
  m.specularColor = rgb("a5874c");
  m.backFaceCulling = false;
  m.diffuseTexture = texture(scene, "Devagiri relief", 768, (g) => {
    g.fillStyle = ["#5f2d20", "#772d18", "#142e41", "#153843", "#761f21"][
      index
    ];
    g.fillRect(0, 0, 768, 768);
    g.translate(384, 384);
    g.strokeStyle = "#f6c36a";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.lineJoin = "round";
    const line = (p: string) => g.stroke(new Path2D(p));
    const oval = (x: number, y: number, rx: number, ry = rx) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
    };
    g.strokeRect(-358, -358, 716, 716);
    g.strokeRect(-342, -342, 684, 684);
    oval(0, -22, 289);
    oval(0, -22, 276);
    g.save();
    g.translate(0, -22);
    g.lineWidth = 2;
    for (let i = 0; i < 48; i++) {
      g.rotate(Math.PI / 24);
      line("M-17 -271 Q0 -204 17 -271 M0 -267 L0 -244");
    }
    g.restore();
    g.lineWidth = 6;
    for (const d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      line(
        "M0 250 Q95 245 184 188 Q125 283 0 277 M0 249 Q24 183 0 145 Q-24 183 0 249 M5 247 Q37 188 106 161 Q84 228 5 247",
      );
      if (index === 2) {
        line(
          "M0 -160 Q74 -160 74 -94 L74 45 M0 46 H119 Q151 64 109 81 H0 M64 81 V112 H0 M0 -39 H45 M0 -22 H45 M0 -5 H45",
        );
      } else {
        line(
          "M0 -210 Q12 -158 66 -141 L84 -81 Q34 -95 0 -91 M0 -134 Q43 -131 68 -113 M0 -77 Q39 -80 82 -64 L74 1 Q69 49 44 66 M29 72 Q68 108 116 109 L153 151 M0 133 Q52 133 85 109 M13 -31 Q38 -44 53 -25 Q38 -13 13 -31",
        );
        oval(34, -28, 4);
        if (index === 0)
          line(
            "M75 -62 Q184 -127 167 -39 Q168 49 94 57 L72 4 M43 10 L79 77 L31 57",
          );
        if (index === 1) {
          line(
            "M60 -27 Q120 -88 105 -8 Q94 21 76 18 M0 -4 Q77 -17 58 52 Q45 91 0 89 M0 41 H30",
          );
          oval(158, 5, 31);
          line("M154 35 L128 111");
        }
        if (index >= 3) {
          line(
            "M76 -8 Q113 -33 87 12 Q76 55 46 68 Q18 94 0 92 M0 50 L17 46 M0 56 Q10 60 17 46",
          );
          oval(81, 34, 12);
          if (index === 4)
            line(
              "M131 84 L185 -64 M165 -55 Q177 -11 203 -49 M139 104 L203 63 M124 134 L212 143",
            );
          else {
            oval(158, 7, 32);
            oval(158, 7, 22);
            line("M134 -11 L181 23 M136 27 L178 -14");
          }
        }
      }
      g.restore();
    }
    if (index === 0)
      line("M-22 1 Q-42 121 35 99 Q96 85 72 55 Q62 105 27 68 Q12 60 22 2");
    if (index !== 2) line("M-10 -65 L0 -43 L10 -65");
    if (index === 2) {
      line("M143 109 V-104 M117 -88 Q143 -16 169 -88");
      oval(0, -21, 9);
    }
  });
  return m;
}
