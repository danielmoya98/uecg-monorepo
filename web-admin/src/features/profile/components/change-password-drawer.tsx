import { Save, Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DrawerShell } from "@/shared/ui/drawer-shell";
import {
  passwordSchema,
  type PasswordFormValues,
} from "../schemas/profile.schema";
import { useChangePassword } from "../hooks/use-change-password";

import { Button, DrawerActions } from '@/shared/ui'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes';
import { formSaver } from '@/shared/lib/unsaved-changes';


interface ChangePasswordDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ChangePasswordDrawer({
  isOpen,
  onClose,
}: ChangePasswordDrawerProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const handleSuccess = () => {
    reset();
    onClose();
  };

  const { changePassword, isSubmitting } = useChangePassword(handleSuccess);

  const onSubmit = (data: PasswordFormValues) => {
    changePassword({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
  };

  // Aviso al cerrar o salir con cambios sin guardar (DECISIONES_UX §12).
  useUnsavedChanges(isDirty, { label: 'la nueva contraseña', save: formSaver(handleSubmit, onSubmit) });

  const handleClose = () => {
    reset();
    onClose();
  };


  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={handleClose}
      title="Cambiar Clave"
      kicker="Seguridad de Acceso"
      icon="🔑"
      headerVariant="default"
      isSubmitting={isSubmitting}
      maxWidth="max-w-md"
    >
      {/* Contenido */}
      <div className="p-4 sm:p-6 overflow-y-auto flex-1 custom-scrollbar">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
        >
                <div className="bg-blue-50 border border-blue-200 p-4 mb-2">
                  <p className="text-micro text-uecg-blue font-bold uppercase tracking-widest leading-relaxed">
                    Su nueva contraseña debe ser segura y no debe compartirla
                    con nadie.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="currentPassword"
                    className="label-swiss !text-micro !mb-1.5"
                  >
                    Contraseña Actual
                  </label>
                  <input
                    id="currentPassword"
                    type="password"
                    {...register("currentPassword")}
                    placeholder="••••••••"
                    className="uecg-field w-full font-black tracking-widest"
                    disabled={isSubmitting}
                    aria-invalid={!!errors.currentPassword}
                    aria-describedby={
                      errors.currentPassword ? "currentPassword-error" : undefined
                    }
                  />
                  {errors.currentPassword && (
                    <p
                      id="currentPassword-error"
                      className="text-micro text-red-500 font-bold uppercase mt-1.5"
                    >
                      {errors.currentPassword.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="newPassword"
                    className="label-swiss !text-micro !mb-1.5"
                  >
                    Nueva Contraseña
                  </label>
                  <input
                    id="newPassword"
                    type="password"
                    {...register("newPassword")}
                    placeholder="••••••••"
                    className="uecg-field w-full font-black tracking-widest"
                    disabled={isSubmitting}
                    aria-invalid={!!errors.newPassword}
                    aria-describedby={
                      errors.newPassword ? "newPassword-error" : undefined
                    }
                  />
                  {errors.newPassword && (
                    <p
                      id="newPassword-error"
                      className="text-micro text-red-500 font-bold uppercase mt-1.5"
                    >
                      {errors.newPassword.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="label-swiss !text-micro !mb-1.5"
                  >
                    Confirmar Nueva Contraseña
                  </label>
                  <input
                    id="confirmPassword"
                    type="password"
                    {...register("confirmPassword")}
                    placeholder="••••••••"
                    className="uecg-field w-full font-black tracking-widest"
                    disabled={isSubmitting}
                    aria-invalid={!!errors.confirmPassword}
                    aria-describedby={
                      errors.confirmPassword ? "confirmPassword-error" : undefined
                    }
                  />
                  {errors.confirmPassword && (
                    <p
                      id="confirmPassword-error"
                      className="text-micro text-red-500 font-bold uppercase mt-1.5"
                    >
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>

                <DrawerActions>
                  <Button variant="dark" size="lg"
                    type="submit"
                    disabled={isSubmitting} className="w-full"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" aria-hidden="true" /> Actualizar Contraseña
                      </>
                    )}
                  </Button>
                </DrawerActions>
              </form>
            </div>
    </DrawerShell>
  );
}

