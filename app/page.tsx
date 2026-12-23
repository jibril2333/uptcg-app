import { buildWorks } from "./card-data";
import { HomeWidgets } from "./components/HomeWidgets";
import { PinnedSeries } from "./components/PinnedSeries";
import { series } from "./series-data";
import { SITE_NAME } from "./site";

export default function Home() {
  const works = buildWorks();
  const knownCodes = new Set(series.map((item) => item.code));
  const newlyDiscovered = works
    .filter((work) => !knownCodes.has(work.code))
    .map((work) => ({ code: work.code, image: work.image, name: work.name }));
  const allSeries = [...newlyDiscovered, ...series];
  const cardCount = works.reduce(
    (total, work) => total + work.datasets.reduce((sum, dataset) => sum + dataset.cardCount, 0),
    0,
  );

  return (
    <main className="main home">
      <header className="home-header">
        <h1>{SITE_NAME}</h1>
        <HomeWidgets cardCount={cardCount} />
      </header>
      <PinnedSeries items={allSeries} />
    </main>
  );
}
