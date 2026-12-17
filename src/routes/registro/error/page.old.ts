import type { Load } from "@sveltejs/kit";
import { registroConfig } from "$lib/data/registro";

export const load: Load = () => {
    return {
        title: `Error de registro | ${registroConfig.edicion}`,
        description: `No fue posible completar el registro para ${registroConfig.edicion}.`
    };
};
