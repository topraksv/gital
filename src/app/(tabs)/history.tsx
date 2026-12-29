import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import ReceiptTurkishLira from "lucide-react-native/icons/receipt-turkish-lira";

import { usePricedSince, useShops } from "../../data/hooks";
import { aisleShares } from "../../domain/catalogue";
import { spentByMonth } from "../../domain/money";
import { tr } from "../../i18n/tr";
import { AisleShares, MONTHS, MonthBars } from "../../ui/charts";
import { ArrivalScope, Button, Card, EmptyState, ReadFailed, Screen, SectionHeader, SlideUp, Tile } from "../../ui/components";
import { usePullSync } from "../../kit/ui/pull-sync";
import { LinkCard } from "../../kit/ui/record-row";
import { TiltLight } from "../../kit/ui/tilt";
import { density, listCard, motion } from "../../ui/theme";

/** Shops drawn a page at a time; the read stays whole, since the month chart reads the same query
 *  and what cost was every animated card mounted at once. */
const PAGE = 30;

export default function History() {
  const shops = useShops();
  const [shown, setShown] = useState(PAGE);
  const router = useRouter();
  const pull = usePullSync();
  const months = spentByMonth(shops.data, new Date(), MONTHS);
  const priced = usePricedSince(months.at(-1)!.start);
  const aisles = aisleShares(priced.data).map(({ aisle, spentMinor }) => ({ name: tr.catalogue.aisles[aisle], spentMinor }));

  return (
    <Screen title={tr.tabs.history} width="workspace" onRefresh={pull}>
      {shops.status === "error" || priced.status === "error" ? (
        <ReadFailed queries={[shops, priced]} />
      ) : shops.updatedAt != null && priced.updatedAt != null ? (
        <ArrivalScope>
          {shops.data.length === 0 ? (
            <EmptyState icon={ReceiptTurkishLira} title={tr.history.emptyTitle} hint={tr.history.emptyHint} skeleton={listCard.tile} />
          ) : (
            <View style={{ gap: density.list.rowGap }}>
              {months.some((month) => month.spentMinor != null) ? (
                <Card style={{ marginBottom: 0 }}>
                  <TiltLight />
                  <SectionHeader flush>{tr.history.months}</SectionHeader>
                  <MonthBars months={months} />
                </Card>
              ) : null}
              {aisles.length > 1 ? (
                <Card style={{ marginBottom: 0 }}>
                  <SectionHeader flush>{tr.history.aisles}</SectionHeader>
                  <AisleShares rows={aisles} />
                </Card>
              ) : null}
              {shops.data.slice(0, shown).map((shop) => (
                <SlideUp key={shop.id} distance={motion.travel.bar}>
                  <LinkCard
                    leading={<Tile id={shop.listId} name={shop.listName} size={listCard.tile} color={shop.color} icon={shop.icon} />}
                    title={shop.listName}
                    detail={tr.history.summary(shop.finishedAt, shop.bought)}
                    figure={tr.history.spent(shop.spentMinor)}
                    hint={tr.history.openHint}
                    onOpen={() => router.push({ pathname: "/shop/[id]", params: { id: shop.id } })}
                  />
                </SlideUp>
              ))}
              {shops.data.length > shown ? (
                <Button variant="secondary" label={tr.history.older} onPress={() => setShown((count) => count + PAGE)} />
              ) : null}
            </View>
          )}
        </ArrivalScope>
      ) : null}
    </Screen>
  );
}
