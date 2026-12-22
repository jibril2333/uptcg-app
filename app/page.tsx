import { buildWorks } from "./card-data";
import { HomeWidgets } from "./components/HomeWidgets";
import { PinnedSeries } from "./components/PinnedSeries";
import { series, smallCover } from "./series-data";

const COLLAGE_TILES = 28;

export default function Home() {
  const works = buildWorks();
  const knownCodes = new Set(series.map((item) => item.code));
  const newlyDiscovered = works
    .filter((work) => !knownCodes.has(work.code))
    .map((work) => ({ code: work.code, ext: "jpg" as const, image: work.image, name: work.name }));
  const allSeries = [...newlyDiscovered, ...series];
  const cardCount = works.reduce(
    (total, work) => total + work.datasets.reduce((sum, dataset) => sum + dataset.cardCount, 0),
    0,
  );

  return (
    <main className="main home">
      <section className="home-stage" aria-label="UPTCG 首頁">
        <div className="home-collage" data-scene-fade="0.62 1" aria-hidden="true">
          <div>
            {series.slice(0, COLLAGE_TILES).map((item) => (
              <img key={item.code} src={smallCover(`/assets/series/${item.code}.${item.ext}`)} alt="" />
            ))}
          </div>
        </div>
        <h1>UPTCG</h1>
        <HomeWidgets cardCount={cardCount} />
      </section>
      <PinnedSeries items={allSeries} />
    </main>
  );
}
