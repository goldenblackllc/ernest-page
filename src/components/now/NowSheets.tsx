"use client";

import { useCallback, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { User } from "firebase/auth";
import { MyLifeDrawer } from "@/components/mylife/MyLifeDrawer";
import type { CharacterProfile } from "@/types/character";
import type { NowPost } from "@/types/post";
import { EMPTY_DRAFT, FinishSheet, type FinishDraft } from "./FinishSheet";
import { TakeActionSheet } from "./TakeActionSheet";
import { NOW_POSTED_EVENT, openNowSheet, useNowSheet } from "./nowSheet";

/**
 * The Now drawer: Take action, then Finish. Done goes straight back to Take action,
 * with an empty list, until the person closes it. What they write in Finish waits
 * here until they post or drop it.
 */
export function NowSheets({ user, profile }: { user: User; profile: CharacterProfile }) {
    const t = useTranslations("now");
    const sheet = useNowSheet();
    const [draft, setDraft] = useState<FinishDraft>(EMPTY_DRAFT);
    const [justPosted, setJustPosted] = useState(false);
    const underway = profile.now?.underway;

    const close = useCallback(() => {
        openNowSheet(null);
        setJustPosted(false);
    }, []);

    if (!sheet) return null;

    const posted = (post: NowPost) => {
        setDraft(EMPTY_DRAFT);
        setJustPosted(true);
        openNowSheet("take");
        window.dispatchEvent(new CustomEvent(NOW_POSTED_EVENT, { detail: post }));
    };
    const dropped = () => {
        setDraft(EMPTY_DRAFT);
        close();
    };

    // In the page body: the header's backdrop blur would trap a fixed drawer inside it
    return createPortal(
        <MyLifeDrawer isOpen onClose={close} label={t("pill")} className="pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {sheet === "finish" && underway ? (
                <FinishSheet
                    user={user}
                    underway={underway}
                    polishDefault={profile.now?.polish === true}
                    draft={draft}
                    setDraft={setDraft}
                    onPosted={posted}
                    onDropped={dropped}
                    onClose={close}
                />
            ) : (
                <TakeActionSheet user={user} justPosted={justPosted} onCommitted={close} onClose={close} />
            )}
        </MyLifeDrawer>,
        document.body,
    );
}
