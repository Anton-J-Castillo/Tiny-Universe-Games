export type GradeLevel =
  | "K"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9-12"
  | "College+";

export interface MathProblem {
  question: string;
  answer: number;
  options: number[];
}

export function generateProblem(
  grade: GradeLevel,
  staminaCost: number,
): MathProblem {
  const difficultyMultiplier =
    staminaCost === 10 ? 1 : staminaCost === 25 ? 1.5 : 2;

  switch (grade) {
    case "K": {
      const type = Math.random();
      if (type < 0.6) {
        // Simple Addition/Subtraction
        const max = 5 * difficultyMultiplier;
        const n1 = Math.floor(Math.random() * max) + 1;
        const n2 = Math.floor(Math.random() * max) + 1;
        const isAdd = Math.random() > 0.4;
        return {
          question: isAdd ? `${n1} + ${n2}` : `${n1 + n2} - ${n1}`,
          answer: isAdd ? n1 + n2 : n2,
          options: generateOptions(isAdd ? n1 + n2 : n2),
        };
      } else {
        // Counting sides
        const shapes = [
          { n: "Triangle", s: 3 },
          { n: "Square", s: 4 },
          { n: "Pentagon", s: 5 },
          { n: "Circle", s: 0 },
        ];
        const s = shapes[Math.floor(Math.random() * shapes.length)];
        return {
          question: `\\text{How many sides does a ${s.n} have?}`,
          answer: s.s,
          options: [0, 3, 4, 5],
        };
      }
    }

    case "1":
    case "2": {
      const type = Math.random();
      if (type < 0.7) {
        // Multi-digit addition/subtraction
        const max = 20 * difficultyMultiplier;
        const n1 = Math.floor(Math.random() * max) + 5;
        const n2 = Math.floor(Math.random() * max) + 5;
        const isAdd = Math.random() > 0.5;
        return {
          question: isAdd ? `${n1} + ${n2}` : `${n1 + n2} - ${n1}`,
          answer: isAdd ? n1 + n2 : n2,
          options: generateOptions(isAdd ? n1 + n2 : n2),
        };
      } else {
        // Basic 3D shapes vertices
        const shapes = [
          { n: "Cube", v: 8 },
          { n: "Pyramid (Square Base)", v: 5 },
          { n: "Sphere", v: 0 },
        ];
        const s = shapes[Math.floor(Math.random() * shapes.length)];
        return {
          question: `\\text{How many vertices does a ${s.n} have?}`,
          answer: s.v,
          options: [0, 4, 5, 8],
        };
      }
    }

    case "3":
    case "4":
    case "5": {
      const type = Math.random();
      if (type < 0.4) {
        // Multiplication / Division
        const n1 = Math.floor(Math.random() * (10 * difficultyMultiplier)) + 2;
        const n2 = Math.floor(Math.random() * 10) + 2;
        const isMult = Math.random() > 0.5;
        return {
          question: isMult ? `${n1} \\times ${n2}` : `${n1 * n2} \\div ${n1}`,
          answer: isMult ? n1 * n2 : n2,
          options: generateOptions(isMult ? n1 * n2 : n2),
        };
      } else if (type < 0.7) {
        // Area / Perimeter
        const L = Math.floor(Math.random() * 8) + 3;
        const W = Math.floor(Math.random() * 5) + 2;
        const isArea = Math.random() > 0.5;
        return {
          question: `\\text{${isArea ? "Area" : "Perimeter"} of Rectangle (L=${L}, W=${W})}`,
          answer: isArea ? L * W : 2 * (L + W),
          options: generateOptions(isArea ? L * W : 2 * (L + W)),
        };
      } else {
        // Simple Fractions
        const d = [2, 4, 8][Math.floor(Math.random() * 3)];
        const n = Math.floor(Math.random() * (d - 1)) + 1;
        return {
          question: `\\frac{${n}}{${d}} + \\frac{1}{${d}} = \\frac{?}{${d}}`,
          answer: n + 1,
          options: [1, 2, 3, 4, 5, 6, 7, 8]
            .sort(() => Math.random() - 0.5)
            .slice(0, 4),
        };
      }
    }

    case "6":
    case "7":
    case "8": {
      const type = Math.random();
      if (type < 0.4) {
        // Pre-Algebra
        const a = Math.floor(Math.random() * 5) + 2;
        const x = Math.floor(Math.random() * 10) + 2;
        const b = Math.floor(Math.random() * 10) + 1;
        const res = a * x + b;
        return {
          question: `${a}x + ${b} = ${res}, \\text{ Solve } x`,
          answer: x,
          options: generateOptions(x),
        };
      } else if (type < 0.7) {
        // Circles
        const r = Math.floor(Math.random() * 5) + 2;
        const isArea = Math.random() > 0.5;
        return {
          question: `\\text{${isArea ? "Area" : "Circumference"} of a circle with radius } ${r} (\\text{Use } \\pi = 3)`,
          answer: isArea ? 3 * r * r : 2 * 3 * r,
          options: generateOptions(isArea ? 3 * r * r : 2 * 3 * r),
        };
      } else {
        // Data sets
        const nums = [2, 4, 6, 8, 10]
          .map((n) => n + Math.floor(Math.random() * 5))
          .sort((a, b) => a - b);
        const isMedian = Math.random() > 0.5;
        return {
          question: `\\text{${isMedian ? "Median" : "Range"} of } [${nums.join(", ")}]`,
          answer: isMedian ? nums[2] : nums[4] - nums[0],
          options: generateOptions(isMedian ? nums[2] : nums[4] - nums[0]),
        };
      }
    }

    case "9-12": {
      const type = Math.random();
      if (type < 0.3) {
        // Algebra II: Quadratics
        const x1 = Math.floor(Math.random() * 5) + 1;
        const x2 = Math.floor(Math.random() * 5) + 1;
        const b = -(x1 + x2);
        const c = x1 * x2;
        return {
          question: `x^2 ${b < 0 ? b : "+" + b}x + ${c} = 0, \\text{ find larger } x`,
          answer: Math.max(x1, x2),
          options: generateOptions(Math.max(x1, x2)),
        };
      } else if (type < 0.6) {
        // Trig: Degrees to Radian concepts / Unit Circle
        const angles = [
          { d: "30^\\circ", ans: 0.5, q: "\\sin(30^\\circ) \\times 10" },
          { d: "60^\\circ", ans: 5, q: "\\cos(60^\\circ) \\times 10" },
          { d: "45^\\circ", ans: 1, q: "\\tan(45^\\circ)" },
        ];
        const choice = angles[Math.floor(Math.random() * angles.length)];
        return {
          question: choice.q,
          answer: choice.ans === 0.5 ? 5 : choice.ans === 1 ? 1 : 5,
          options: [0, 1, 5, 10],
        };
      } else {
        // Logs & Exponentials
        const b = [2, 3, 5][Math.floor(Math.random() * 3)];
        const x = Math.floor(Math.random() * 3) + 2;
        const res = Math.pow(b, x);
        return {
          question: `\\log_{${b}}(${res}) = x, \\text{ Solve } x`,
          answer: x,
          options: generateOptions(x),
        };
      }
    }

    case "College+": {
      const type = Math.random();
      if (type < 0.35) {
        // AP Calculus: Derivatives
        const a = Math.floor(Math.random() * 5) + 2;
        const n = Math.floor(Math.random() * 2) + 2;
        const x = 2;
        const ans = a * n * Math.pow(x, n - 1);
        return {
          question: `\\frac{d}{dx}[${a}x^{${n}}] \\text{ at } x=${x}`,
          answer: ans,
          options: generateOptions(ans),
        };
      } else if (type < 0.7) {
        // AP Statistics: Normal distribution / Z-score
        // Question: If Mean=100, Std=15, what is Z-score for X?
        const mean = 100;
        const std = 15;
        const x = mean + std * (Math.floor(Math.random() * 3) + 1);
        const ans = (x - mean) / std;
        return {
          question: `\\text{Mean}=100, \\sigma=15, \\text{ find Z-score for } X=${x}`,
          answer: ans,
          options: [1, 2, 3, 4],
        };
      } else {
        // AP Precalc: Matrices (Determinant 2x2)
        const a = Math.floor(Math.random() * 4) + 1;
        const b = Math.floor(Math.random() * 4) + 1;
        const c = Math.floor(Math.random() * 4);
        const d = Math.floor(Math.random() * 4) + 1;
        const det = a * d - b * c;
        return {
          question: `\\text{Det} \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{pmatrix}`,
          answer: det,
          options: generateOptions(det),
        };
      }
    }

    default:
      return {
        question: "1 + 1",
        answer: 2,
        options: [1, 2, 3, 4],
      };
  }
}

function generateOptions(answer: number): number[] {
  const options = new Set<number>();
  options.add(answer);
  while (options.size < 4) {
    const offset = Math.floor(Math.random() * 10) - 5;
    const wrong = Math.abs(answer + (offset === 0 ? 1 : offset));
    options.add(wrong);
  }
  return Array.from(options).sort(() => Math.random() - 0.5);
}
