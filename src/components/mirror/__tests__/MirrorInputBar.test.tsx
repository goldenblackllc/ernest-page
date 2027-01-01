import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { createRef } from "react";
import { MirrorInputBar } from "../MirrorInputBar";

function renderBar(input: string, isTooLong: boolean) {
    const onSubmit = vi.fn();
    render(
        <MirrorInputBar
            textareaRef={createRef<HTMLTextAreaElement>()}
            input={input}
            onInputChange={() => {}}
            onSubmit={onSubmit}
            onStop={() => {}}
            isLoading={false}
            isSessionLimited={false}
            isTooLong={isTooLong}
        />,
    );
    return onSubmit;
}

describe("MirrorInputBar", () => {
    it("sends a message within the limit", () => {
        const onSubmit = renderBar("Hello", false);
        expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
        fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it("won't send a message over the limit", () => {
        const onSubmit = renderBar("Hello", true);
        expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
        fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
        expect(onSubmit).not.toHaveBeenCalled();
    });
});
