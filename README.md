# My Inflation

**Try it:** https://khushu-cs.github.io/my-inflation/

The inflation rate on the news is an average of everyone's spending. Nobody actually spends like the average. A renter, a family paying a fixed mortgage and a retiree with big medical bills all live through the same price changes and still end up with very different numbers.

This is a small tool that works out yours. You put in roughly what you spend in a month now, pick a start date, and it tells you what the same things cost back then, and how your rise compares with the official figure.

Then it goes a few steps further:

- **Did your pay keep up?** Put in your pay then and now and it tells you whether you're ahead or behind your own prices, in percent and in dollars.
- **Two households, same prices.** Put your budget next to another one (a family with a fixed mortgage, a retiree, a city renter with no car) and see both lines over time.
- **What if prices keep moving?** Start from "the last 12 months repeat", "gas spikes 30%" or "a calm 2% year", drag any line, and see what your month would cost a year from now.
- **Biggest movers this year.** Every index ranked by its change over the latest 12 months, with what $100 of last year's spending costs now.
- **Your area, not just the country.** One click switches every number on the page to the price indexes BLS publishes for the New York-Newark-Jersey City area.

![The calculator](docs/img/calculator.png)

## What it shows

Using the three example budgets on the page, since January 2020:

| Example budget | Their prices went up | Official CPI |
|---|---|---|
| Student renting | +31.6% | +30.1% |
| Retired homeowner | +26.4% | +30.1% |
| Family with a fixed mortgage and two cars | +16.9% | +30.1% |

The student is hit hardest because rent (+34%) is half of their budget. The family does best because their biggest bill, a fixed-rate mortgage, didn't change at all, even though their gas and groceries went up as much as anyone's.

Over the last 12 months the three are much closer (+3.3%, +3.0% and +3.8%), which is the other lesson: the gap between people builds up slowly.

A few things from the price data itself:

- Electricity is up 46% since January 2020, more than any other line in the tool.
- Gasoline jumped 37% between February and May 2026, and has bounced up and down since.
- Phone, internet and school costs are up only 9% in the same period.

## The New York area is different

Since January 2020 the headline number is almost the same in the New York area (+29.6%) and nationally (+30.1%). The parts underneath are not:

| Since January 2020 | New York area | Whole US |
|---|---|---|
| Rent | +26.4% | +34.0% |
| Gasoline | +50.5% | +43.5% |
| Transportation | +47.5% | +36.0% |
| Recreation | +32.1% | +20.7% |
| Health care | +9.6% | +16.3% |
| Clothes | +1.5% | +11.8% |

Rent is the surprise. New York-area rents fell during 2020 and 2021 while people left the city, so they started their climb from a lower point. That's why the example student renter comes out at +28.1% with New York prices, against +31.6% with national ones.

## How it works

Each budget line is matched to one Consumer Price Index from the Bureau of Labor Statistics:

| Budget line | Index | FRED code |
|---|---|---|
| Rent | Rent of primary residence | CUSR0000SEHA |
| Mortgage, fixed rate | none, counts as 0% | |
| Groceries | Food at home | CUSR0000SAF11 |
| Eating out | Food away from home | CUSR0000SEFV |
| Gas | Gasoline, all types | CUSR0000SETB01 |
| Electricity | Electricity | CUSR0000SEHF01 |
| Car insurance, repairs, transit | Transportation | CPITRNSL |
| Health care | Medical care | CPIMEDSL |
| Clothes | Apparel | CPIAPPSL |
| Fun | Recreation | CPIRECSL |
| Phone, internet, school | Education and communication | CPIEDUSL |
| Everything else | All items | CPIAUCSL |

The amounts you type are what you spend now. For each line I work back to what the same things cost in the start month, by dividing by how much that line's index has risen. Then I compare the two totals. That's a fixed-basket (Laspeyres) index on your start-month basket, the same idea the official CPI uses, with your basket in place of the national one.

```
cost then  = sum over lines of  amount now / (index now / index at start)
your rate  = total now / cost then  -  1
```

`src/check_examples.py` does the same sum in Python, so the numbers in the browser can be checked against an independent calculation.

## Things I had to decide

- **October 2025 is missing.** The 2025 federal shutdown stopped price collection, and BLS never published October 2025 for most indexes. I left it blank instead of filling it in, the chart shows a gap, and you can't choose it as a start month.
- **A fixed mortgage is 0%.** The official CPI doesn't measure mortgage payments at all (it uses a rent-equivalent for homeowners). For someone who already has a fixed-rate loan, the payment really doesn't change, so that's how I count it.
- **Transportation is a rough match.** There isn't a monthly index for "car insurance plus repairs plus transit" in this download, so those share the broad transportation index, which also includes fuel and car prices. The page says so.
- **National or New York area.** The default is the U.S. city average. The area option uses the New York-Newark-Jersey City indexes (FRED codes starting CUURA101, for example CUURA101SEHA for rent). BLS doesn't publish an area index for used cars, and its area electricity index stops after December 2024, so those two stay national and the page marks them. Area indexes aren't seasonally adjusted, so short periods are noisier than with the national ones.

## Files

```
raw/cpi_all.csv            the national FRED download (seasonally adjusted, monthly, 1947 onward)
raw/cpi_ny.csv             the New York-Newark-Jersey City indexes from FRED (not adjusted, 2000 onward)
src/build_data.py          trims to 2000 onward and writes docs/data/cpi.json
src/check_examples.py      recomputes the example budgets in Python
docs/                      the page: index.html, style.css, app.js
```

No framework and no server. The page is plain HTML, CSS and JavaScript reading a 40 KB data file, and nothing you type leaves your browser. The "copy a link" button puts your budget in the URL so you can share it.

To rebuild:

```bash
python src/build_data.py
python src/check_examples.py
cd docs && python -m http.server
```

## Data

U.S. Bureau of Labor Statistics, Consumer Price Index for All Urban Consumers (CPI-U), seasonally adjusted, retrieved from FRED, Federal Reserve Bank of St. Louis. January 2000 to November 2026.

Built by [Khushi Patel](https://khushu-cs.github.io/).
