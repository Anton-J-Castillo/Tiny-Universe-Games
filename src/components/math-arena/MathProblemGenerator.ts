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
  staminaCost: number
): MathProblem {
  // Difficulty increases with stamina cost
  const difficultyMultiplier =
    staminaCost === 10 ? 1 : staminaCost === 25 ? 1.5 : 2;

  switch (grade) {
    case "K": {
      const type = Math.random();
      if (type < 0.5) {
        // Addition
        const num1 = Math.floor(Math.random() * (5 * difficultyMultiplier)) + 1;
        const num2 = Math.floor(Math.random() * (5 * difficultyMultiplier)) + 1;
        const answer = num1 + num2;
        return {
          question: `${num1} + ${num2}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.8) {
        // Subtraction
        const num1 =
          Math.floor(Math.random() * (10 * difficultyMultiplier)) + 5;
        const num2 = Math.floor(Math.random() * num1) + 1;
        const answer = num1 - num2;
        return {
          question: `${num1} - ${num2}`,
          answer,
          options: generateOptions(answer),
        };
      } else {
        // Geometry: Sides of shapes
        const shapes = [
          { name: "Triangle", sides: 3 },
          { name: "Square", sides: 4 },
          { name: "Pentagon", sides: 5 },
          { name: "Hexagon", sides: 6 },
        ];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        return {
          question: `\\text{How many sides does a ${shape.name} have?}`,
          answer: shape.sides,
          options: generateOptions(shape.sides),
        };
      }
    }

    case "1":
    case "2": {
      const type = Math.random();
      if (type < 0.6) {
        // Addition and Subtraction
        const maxRange = 20 * difficultyMultiplier;
        let num1 = Math.floor(Math.random() * maxRange) + 5;
        let num2 = Math.floor(Math.random() * maxRange) + 5;
        const op = Math.random() > 0.5 ? "+" : "-";
        if (op === "-" && num1 < num2) [num1, num2] = [num2, num1];
        const answer = op === "+" ? num1 + num2 : num1 - num2;
        return {
          question: `${num1} ${op === "-" ? "-" : "+"} ${num2}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.8) {
        // Probability: Fair Coin
        const outcomes = ["Heads", "Tails"];
        const target = outcomes[Math.floor(Math.random() * 2)];
        return {
          question: `\\text{Flip a fair coin. P(${target}) = ?}/2`,
          answer: 1,
          options: [0, 1, 2, 3],
        };
      } else {
        // Geometry: 3D Shapes
        const shapes = [
          { name: "Cube", vertices: 8 },
          { name: "Rectangular Prism", vertices: 8 },
          { name: "Triangular Pyramid", vertices: 4 },
        ];
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        return {
          question: `\\text{How many vertices does a ${shape.name} have?}`,
          answer: shape.vertices,
          options: generateOptions(shape.vertices),
        };
      }
    }

    case "3":
    case "4":
    case "5": {
      const type = Math.random();
      if (type < 0.25) {
        // Multiplication
        const num1 =
          Math.floor(Math.random() * (12 * difficultyMultiplier)) + 2;
        const num2 = Math.floor(Math.random() * 10) + 2;
        const answer = num1 * num2;
        return {
          question: `${num1} \\times ${num2}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.45) {
        // Division (clean)
        const num2 = Math.floor(Math.random() * 9) + 2;
        const ans = Math.floor(Math.random() * (10 * difficultyMultiplier)) + 2;
        const num1 = num2 * ans;
        return {
          question: `${num1} \\div ${num2}`,
          answer: ans,
          options: generateOptions(ans),
        };
      } else if (type < 0.6) {
        // Fraction Addition (same denominator)
        const denominators = [2, 3, 4, 5, 6, 8];
        const d = denominators[Math.floor(Math.random() * denominators.length)];
        const n1 = Math.floor(Math.random() * (d - 1)) + 1;
        const n2 = Math.floor(Math.random() * (d - n1));
        const answer = n1 + n2;
        return {
          question: `\\frac{${n1}}{${d}} + \\frac{${n2}}{${d}} = \\frac{?}{${d}}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.75) {
        // Decimal Addition (tenths)
        const num1 = (Math.floor(Math.random() * 20) + 1) / 10;
        const num2 = (Math.floor(Math.random() * 20) + 1) / 10;
        const answer = Math.round((num1 + num2) * 10);
        return {
          question: `${num1.toFixed(1)} + ${num2.toFixed(1)} = ?`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.9) {
        // Mean of 3 numbers
        const nums = [
          Math.floor(Math.random() * 10) + 1,
          Math.floor(Math.random() * 10) + 1,
          Math.floor(Math.random() * 10) + 1,
        ];
        const sum = nums.reduce((a, b) => a + b, 0);
        const answer = Math.floor(sum / 3);
        return {
          question: `\\text{Mean of } ${nums[0]}, ${nums[1]}, ${nums[2]}`,
          answer,
          options: generateOptions(answer),
        };
      } else {
        // Perimeter of rectangle
        const length =
          Math.floor(Math.random() * 10 * difficultyMultiplier) + 3;
        const width = Math.floor(Math.random() * 8) + 2;
        const answer = 2 * (length + width);
        return {
          question: `\\text{Perimeter of rectangle (L=${length}, W=${width})}`,
          answer,
          options: generateOptions(answer),
        };
      }
    }

    case "6": {
      const type = Math.random();
      if (type < 0.25) {
        // Percentages
        const percentages = [10, 20, 25, 50, 75];
        const percent =
          percentages[Math.floor(Math.random() * percentages.length)];
        const num = Math.floor(Math.random() * 10) * 10 + 20;
        const answer = (percent * num) / 100;
        return {
          question: `${percent}\\% \\text{ of } ${num}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.5) {
        // Median
        const nums = [
          Math.floor(Math.random() * 20) + 1,
          Math.floor(Math.random() * 20) + 1,
          Math.floor(Math.random() * 20) + 1,
          Math.floor(Math.random() * 20) + 1,
          Math.floor(Math.random() * 20) + 1,
        ].sort((a, b) => a - b);
        const answer = nums[2];
        return {
          question: `\\text{Median of } ${nums.join(", ")}`,
          answer,
          options: generateOptions(answer),
        };
      } else if (type < 0.7) {
        // Probability: Single Die
        const target = Math.floor(Math.random() * 6) + 1;
        return {
          question: `\\text{Roll a die. P(${target}) = ?}/6`,
          answer: 1,
          options: [0, 1, 2, 3],
        };
      } else {
        // Fraction Multiplication
        const n1 = Math.floor(Math.random() * 5) + 1;
        const d1 = Math.floor(Math.random() * 5) + 2;
        const n2 = Math.floor(Math.random() * 5) + 1;
        const d2 = Math.floor(Math.random() * 5) + 2;
        const answerNum = n1 * n2;
        const answerDen = d1 * d2;
        // Simplify if possible
        const gcd = (a: number, b: number): number =>
          b === 0 ? a : gcd(b, a % b);
        const divisor = gcd(answerNum, answerDen);
        const finalNum = answerNum / divisor;
        const finalDen = answerDen / divisor;
        return {
          question: `\\frac{${n1}}{${d1}} \\times \\frac{${n2}}{${d2}} = \\frac{?}{${finalDen}}`,
          answer: finalNum,
          options: generateOptions(finalNum),
        };
      }
    }

    case "7":
    case "8": {
      const type = Math.random();
      if (type < 0.2) {
        // Pre-Algebra: x + a = b
        const a = Math.floor(Math.random() * 20 * difficultyMultiplier) + 5;
        const x = Math.floor(Math.random() * 20) + 2;
        const b = x + a;
        return {
          question: `x + ${a} = ${b}, \\text{ Solve } x.`,
          answer: x,
          options: generateOptions(x),
        };
      } else if (type < 0.35) {
        // Ratios: a:b = c:x
        const a = 2 + Math.floor(Math.random() * 4);
        const b = a * (2 + Math.floor(Math.random() * 3));
        const c = a * (2 + Math.floor(Math.random() * 2));
        const xValue = (b * c) / a;
        return {
          question: `${a}:${b} = ${c}:x, \\text{ Solve } x.`,
          answer: xValue,
          options: generateOptions(xValue),
        };
      } else if (type < 0.5) {
        // Geometry Area
        const base = Math.floor(Math.random() * 10 * difficultyMultiplier) + 5;
        const height = Math.floor(Math.random() * 10) + 5;
        const isTriangle = Math.random() > 0.5;
        const area = isTriangle ? (base * height) / 2 : base * height;
        return {
          question: `\\text{Area of } ${
            isTriangle ? "\\text{Triangle}" : "\\text{Rectangle}"
          } \\text{ (} b=${base}, h=${height} \\text{)}`,
          answer: area,
          options: generateOptions(area),
        };
      } else if (type < 0.65) {
        // Statistics: Range or Mode
        const nums = [
          Math.floor(Math.random() * 15) + 1,
          Math.floor(Math.random() * 15) + 1,
          Math.floor(Math.random() * 15) + 1,
          Math.floor(Math.random() * 15) + 1,
          Math.floor(Math.random() * 15) + 1,
        ];
        const isRange = Math.random() > 0.5;
        if (isRange) {
          const answer = Math.max(...nums) - Math.min(...nums);
          return {
            question: `\\text{Range of } ${nums.join(", ")}`,
            answer,
            options: generateOptions(answer),
          };
        } else {
          // Mode - ensure there's a mode
          const duplicate = nums[0];
          nums[1] = duplicate;
          return {
            question: `\\text{Mode of } ${nums.join(", ")}`,
            answer: duplicate,
            options: generateOptions(duplicate),
          };
        }
      } else if (type < 0.8) {
        // Pythagorean Theorem
        const triples = [
          [3, 4, 5],
          [5, 12, 13],
          [8, 15, 17],
          [7, 24, 25],
        ];
        const triple = triples[Math.floor(Math.random() * triples.length)];
        const multiplier = Math.floor(Math.random() * 2) + 1;
        const a = triple[0] * multiplier;
        const b = triple[1] * multiplier;
        const c = triple[2] * multiplier;
        const findSide = Math.floor(Math.random() * 3);
        if (findSide === 0) {
          return {
            question: `a^2 + ${b}^2 = ${c}^2, \\text{ Solve } a.`,
            answer: a,
            options: generateOptions(a),
          };
        } else if (findSide === 1) {
          return {
            question: `${a}^2 + b^2 = ${c}^2, \\text{ Solve } b.`,
            answer: b,
            options: generateOptions(b),
          };
        } else {
          return {
            question: `${a}^2 + ${b}^2 = c^2, \\text{ Solve } c.`,
            answer: c,
            options: generateOptions(c),
          };
        }
      } else {
        // Independent Events Probability
        const coinOutcomes = 2;
        const dieOutcomes = 6;
        const totalOutcomes = coinOutcomes * dieOutcomes;
        return {
          question: `\\text{Flip coin + roll die. Total outcomes = ?}`,
          answer: totalOutcomes,
          options: generateOptions(totalOutcomes),
        };
      }
    }

    case "9-12": {
      const type = Math.random();
      if (type < 0.2) {
        const a = Math.floor(Math.random() * 5) + 2;
        const b = Math.floor(Math.random() * 5) + 2;
        const middle = a + b;
        const last = a * b;
        return {
          question: `x^2 - ${middle}x + ${last} = 0, \\text{ find positive } x.`,
          answer: a,
          options: generateOptions(a),
        };
      } else if (type < 0.4) {
        const angles = [
          { d: "30^\\circ", v: "1/2", a: 5 },
          { d: "45^\\circ", v: "\\sqrt{2}/2", a: 7 },
          { d: "60^\\circ", v: "\\sqrt{3}/2", a: 9 },
          { d: "90^\\circ", v: "1", a: 10 },
          { d: "120^\\circ", v: "\\sqrt{3}/2", a: 9 },
          { d: "150^\\circ", v: "1/2", a: 5 },
          { d: "180^\\circ", v: "0", a: 0 },
        ];
        const choice = angles[Math.floor(Math.random() * angles.length)];
        return {
          question: `10 \\times \\sin(${choice.d}) = x`,
          answer: choice.a,
          options: [0, 5, 7, 9, 10].sort(() => Math.random() - 0.5),
        };
      } else if (type < 0.6) {
        const b = 2 + Math.floor(Math.random() * 3);
        const x = 2 + Math.floor(Math.random() * 2);
        const val = Math.pow(b, x);
        return {
          question: `\\log_{${b}}(${val}) = x, \\text{ Solve } x.`,
          answer: x,
          options: generateOptions(x),
        };
      } else if (type < 0.8) {
        const h = Math.floor(Math.random() * 5);
        const k = Math.floor(Math.random() * 5);
        const r = 2 + Math.floor(Math.random() * 4);
        return {
          question: `(x-${h})^2 + (y-${k})^2 = ${
            r * r
          }, \\text{ find radius } r.`,
          answer: r,
          options: generateOptions(r),
        };
      } else {
        const triples = [
          [6, 8, 10],
          [5, 12, 13],
          [9, 12, 15],
          [8, 15, 17],
        ];
        const t = triples[Math.floor(Math.random() * triples.length)];
        return {
          question: `\\text{Similar Triangles: } \\frac{x}{${t[0]}} = \\frac{${
            t[1] * 2
          }}{${t[1]}}, \\text{ Solve } x.`,
          answer: t[0] * 2,
          options: generateOptions(t[0] * 2),
        };
      }
    }

    case "College+": {
      const type = Math.random();
      if (type < 0.25) {
        const a = Math.floor(Math.random() * 5) + 2;
        const n = Math.floor(Math.random() * 3) + 2;
        const k = 1 + Math.floor(Math.random() * 2);
        const ans = a * n * Math.pow(k, n - 1);
        return {
          question: `\\frac{d}{dx}[${a}x^{${n}}] \\text{ at } x=${k}`,
          answer: ans,
          options: generateOptions(ans),
        };
      } else if (type < 0.5) {
        const n = Math.floor(Math.random() * 3) + 1;
        const a = Math.floor(Math.random() * 5) + 1;
        const ans = Math.pow(a, n + 1) / (n + 1);
        if (!Number.isInteger(ans)) {
          return generateProblem(grade, staminaCost);
        }
        return {
          question: `\\int_{0}^{${a}} x^{${n}} \\, dx`,
          answer: ans,
          options: generateOptions(ans),
        };
      } else if (type < 0.75) {
        const a = 3 + Math.floor(Math.random() * 4);
        const ans = Math.floor(a * 0.5);
        return {
          question: `\\text{Law of Sines: } \\frac{${a}}{\\sin(90^\\circ)} = \\frac{x}{\\sin(30^\\circ)}, \\text{ Solve } x.`,
          answer: ans,
          options: generateOptions(ans),
        };
      } else {
        const n = Math.floor(Math.random() * 3) + 2;
        const k = 1;
        const pascal = [
          [1, 1],
          [1, 2, 1],
          [1, 3, 3, 1],
          [1, 4, 6, 4, 1],
        ];
        const row = pascal[n - 1];
        const ans = row[k];
        return {
          question: `\\text{Coefficient of } x^{${
            n - k
          }}y^{${k}} \\text{ in } (x+y)^{${n}}`,
          answer: ans,
          options: generateOptions(ans),
        };
      }
    }
    default:
      console.error(`Unknown grade level: "${grade}"`);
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
