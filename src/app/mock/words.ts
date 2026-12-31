// An amount in words, as a Nigerian receipt gives it: "Fifty-nine thousand, one hundred and twenty-five naira only".
const SMALL = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const underHundred = (n: number) => n < 20 ? SMALL[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${SMALL[n % 10]}` : ""}`;
const underThousand = (n: number) => n < 100 ? underHundred(n) : `${SMALL[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${underHundred(n % 100)}` : ""}`;

export const nairaInWords = (amount: number) => {
  let rest = Math.round(Math.abs(amount));
  const parts: string[] = [];
  for (const [size, name] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]] as const)
    if (rest >= size) { parts.push(`${underThousand(Math.floor(rest / size))} ${name}`); rest %= size; }
  const last = rest || !parts.length ? underThousand(rest) : "";
  const said = [parts.join(", "), last].filter(Boolean).join(rest < 100 ? " and " : ", ");
  return `${said[0].toUpperCase()}${said.slice(1)} naira only`;
};
