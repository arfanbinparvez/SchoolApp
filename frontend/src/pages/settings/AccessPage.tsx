import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, Plus, Shield, Pencil, Trash2, Users } from "lucide-react"
import { PageHeader } from "@/components/layout/AppShell"
import { Alert, EmptyState, LoadingState } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Field, Input } from "@/components/ui/input"
import {
  createRole,
  createUser,
  deleteRole,
  deleteUser,
  getRole,
  listPermissions,
  listRoles,
  listUsers,
  updateRole,
  updateRolePermissions,
  updateUser,
  type UserAccount,
} from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { formatRoleLabel } from "@/lib/format"

function groupPermissions(permissions: { id: number; code: string; description: string }[]) {
  const groups = new Map<string, typeof permissions>()
  for (const permission of permissions) {
    const group = permission.code.split("_")[0] ?? permission.code
    const list = groups.get(group) ?? []
    list.push(permission)
    groups.set(group, list)
  }
  return [...groups.entries()]
}

type UserForm = {
  username: string
  password: string
  confirmPassword: string
  fullName: string
  roleId: number | null
  active: boolean
}

const emptyUserForm: UserForm = { username: "", password: "", confirmPassword: "", fullName: "", roleId: null, active: true }

export function AccessPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const permissions = user?.permissions ?? []
  const canManageRoles = permissions.includes("ROLE_MANAGE")
  const canManageUsers = permissions.includes("USER_MANAGE")
  const isAdmin = (user?.roleName ?? "") === "Admin"

  const rolesQuery = useQuery({ queryKey: ["roles"], queryFn: listRoles })
  const permissionsQuery = useQuery({ queryKey: ["permissions"], queryFn: listPermissions })
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: listUsers })

  const [actionError, setActionError] = useState<string | null>(null)

  // Role modals
  const [createRoleOpen, setCreateRoleOpen] = useState(false)
  const [roleName, setRoleName] = useState("")
  const [renamingRole, setRenamingRole] = useState<{ id: number; name: string } | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null)
  const [selectedPermissionIds, setSelectedPermissionIds] = useState<Set<number>>(new Set())

  // User modals
  const [userModal, setUserModal] = useState<"create" | "edit" | null>(null)
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null)
  const [userForm, setUserForm] = useState<UserForm>(emptyUserForm)
  const [passwordEditOpen, setPasswordEditOpen] = useState(false)

  const editingRoleQuery = useQuery({
    queryKey: ["role", editingRoleId],
    queryFn: () => getRole(editingRoleId!),
    enabled: editingRoleId != null,
  })

  const permissionGroups = useMemo(
    () => groupPermissions(permissionsQuery.data ?? []),
    [permissionsQuery.data],
  )

  const roleDetail = editingRoleQuery.data
  useEffect(() => {
    if (roleDetail) {
      setSelectedPermissionIds(new Set(roleDetail.permissions.map((p) => p.id)))
    }
  }, [roleDetail])

  const invalidateRoles = () => {
    void queryClient.invalidateQueries({ queryKey: ["roles"] })
    void queryClient.invalidateQueries({ queryKey: ["role"] })
    void queryClient.invalidateQueries({ queryKey: ["users"] })
    void queryClient.invalidateQueries({ queryKey: ["auth"] })
  }

  const createRoleMutation = useMutation({
    mutationFn: () => createRole({ name: roleName.trim() }),
    onSuccess: () => {
      setRoleName("")
      setCreateRoleOpen(false)
      invalidateRoles()
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not create role."),
  })

  const renameMutation = useMutation({
    mutationFn: () => updateRole(renamingRole!.id, { name: renameValue.trim() }),
    onSuccess: () => {
      setRenamingRole(null)
      setRenameValue("")
      invalidateRoles()
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not rename role."),
  })

  const permissionsMutation = useMutation({
    mutationFn: () => updateRolePermissions(editingRoleId!, [...selectedPermissionIds]),
    onSuccess: () => {
      setEditingRoleId(null)
      invalidateRoles()
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not save permissions."),
  })

  const deleteRoleMutation = useMutation({
    mutationFn: (id: number) => deleteRole(id),
    onSuccess: invalidateRoles,
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not delete role."),
  })

  const invalidateUsers = () => {
    void queryClient.invalidateQueries({ queryKey: ["users"] })
    void queryClient.invalidateQueries({ queryKey: ["auth"] })
  }

  const createUserMutation = useMutation({
    mutationFn: () =>
      createUser({
        username: userForm.username.trim(),
        password: userForm.password,
        fullName: userForm.fullName.trim(),
        roleId: userForm.roleId!,
        active: userForm.active,
      }),
    onSuccess: () => {
      setUserModal(null)
      setUserForm(emptyUserForm)
      invalidateUsers()
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not create user."),
  })

  const updateUserMutation = useMutation({
    mutationFn: () =>
      updateUser(editingUser!.id, {
        fullName: userForm.fullName.trim(),
        roleId: userForm.roleId!,
        active: userForm.active,
        ...(userForm.password.trim() ? { password: userForm.password } : {}),
      }),
    onSuccess: () => {
      setUserModal(null)
      setEditingUser(null)
      setUserForm(emptyUserForm)
      invalidateUsers()
    },
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not update user."),
  })

  const deleteUserMutation = useMutation({
    mutationFn: (id: number) => deleteUser(id),
    onSuccess: invalidateUsers,
    onError: (error) => setActionError(error instanceof Error ? error.message : "Could not delete user."),
  })

  const openCreateUser = () => {
    setUserForm({ ...emptyUserForm, roleId: rolesQuery.data?.[0]?.id ?? null })
    setPasswordEditOpen(false)
    setActionError(null)
    setUserModal("create")
  }

  const openEditUser = (account: UserAccount) => {
    setEditingUser(account)
    setUserForm({
      username: account.username,
      password: "",
      confirmPassword: "",
      fullName: account.fullName,
      roleId: account.roleId,
      active: account.active,
    })
    setPasswordEditOpen(false)
    setActionError(null)
    setUserModal("edit")
  }

  const userPending = createUserMutation.isPending || updateUserMutation.isPending
  const passwordsMatch = userForm.password === userForm.confirmPassword
  const userCanSubmit =
    userForm.fullName.trim().length > 0 &&
    userForm.roleId != null &&
    (userModal === "edit"
      ? (!passwordEditOpen || (userForm.password.length >= 8 && passwordsMatch))
      : userForm.username.trim().length > 0 && userForm.password.length >= 8 && passwordsMatch)

  const submitUser = (event: React.FormEvent) => {
    event.preventDefault()
    if (!userCanSubmit || userPending) return
    if (userModal === "create") createUserMutation.mutate()
    else updateUserMutation.mutate()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles & users"
        description="Roles define what users can do; user accounts log in with a role and password."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate("/settings")}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Back to settings
          </Button>
        }
      />

      {actionError ? <Alert tone="error">{actionError}</Alert> : null}

      {/* Roles section */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">Roles</h2>
              <p className="text-[12px] text-slate-500">Permission sets assigned to user accounts.</p>
            </div>
          </div>
          {canManageRoles ? (
            <Button
              size="sm"
              onClick={() => { setRoleName(""); setActionError(null); setCreateRoleOpen(true) }}
            >
              <Plus className="h-4 w-4 mr-2" /> Create role
            </Button>
          ) : null}
        </div>

        {rolesQuery.isLoading ? <LoadingState label="Loading roles..." /> : null}
        {rolesQuery.error instanceof Error ? <Alert tone="warning">{rolesQuery.error.message}</Alert> : null}
        {!rolesQuery.isLoading && (rolesQuery.data ?? []).length === 0 ? (
          <EmptyState title="No roles found">Roles could not be loaded.</EmptyState>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2">
          {(rolesQuery.data ?? []).map((role) => (
            <div key={role.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
              <div>
                <p className="font-medium text-slate-900">{formatRoleLabel(role.name)}</p>
                <p className="text-[12px] text-slate-500">{role.name === "Admin" ? "Protected system role" : "Custom role"}</p>
              </div>
              {canManageRoles && role.name !== "Admin" ? (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setRenameValue(role.name); setActionError(null); setRenamingRole({ id: role.id, name: role.name }) }}
                  >
                    Rename
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => { setActionError(null); setEditingRoleId(role.id) }}>
                    <Pencil className="h-4 w-4 mr-1" /> Permissions
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={deleteRoleMutation.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete role "${formatRoleLabel(role.name)}"?`)) {
                        deleteRoleMutation.mutate(role.id)
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>

      {/* Users section */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-slate-900">User accounts</h2>
              <p className="text-[12px] text-slate-500">Login accounts, role assignment, and passwords.</p>
            </div>
          </div>
          {isAdmin ? (
            <Button size="sm" onClick={openCreateUser}>
              <Plus className="h-4 w-4 mr-2" /> Add user
            </Button>
          ) : null}
        </div>

        {usersQuery.isLoading ? <LoadingState label="Loading users..." /> : null}
        {usersQuery.error instanceof Error ? <Alert tone="warning">{usersQuery.error.message}</Alert> : null}
        {!usersQuery.isLoading && (usersQuery.data ?? []).length === 0 ? (
          <EmptyState title="No user accounts">No accounts are visible to you.</EmptyState>
        ) : null}

        {(usersQuery.data ?? []).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-[13px]">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Name</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Username</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Role</th>
                  <th className="px-4 py-3 text-left font-semibold text-slate-600">Status</th>
                  {canManageUsers ? <th className="px-4 py-3 text-right font-semibold text-slate-600">Actions</th> : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(usersQuery.data ?? []).map((account) => {
                  const isSelf = account.id === user?.id
                  return (
                  <tr key={account.id} className={isSelf ? "bg-teal-50 hover:bg-teal-50" : "hover:bg-slate-50"}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {account.fullName}
                      {isSelf ? <span className="ml-2"><Badge tone="info">You</Badge></span> : null}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{account.username}</td>
                    <td className="px-4 py-3"><Badge>{formatRoleLabel(account.roleName)}</Badge></td>
                    <td className="px-4 py-3">
                      <Badge tone={account.active ? "success" : "neutral"}>{account.active ? "Active" : "Inactive"}</Badge>
                    </td>
                    {canManageUsers ? (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="outline" size="sm" onClick={() => openEditUser(account)}>
                            <Pencil className="h-4 w-4 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={deleteUserMutation.isPending}
                            onClick={() => {
                              if (window.confirm(`Delete user "${account.fullName}"? This cannot be undone.`)) {
                                deleteUserMutation.mutate(account.id)
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : null}
      </Card>

      {/* Create role modal */}
      {createRoleOpen ? (
        <ModalShell title="Create role" description="Give the role a name, then assign permissions." onClose={() => setCreateRoleOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (roleName.trim()) createRoleMutation.mutate() }}>
            <Field label="Role name" required>
              <Input value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="e.g. Teacher, Librarian" required autoFocus />
            </Field>
            <ModalFooter onCancel={() => setCreateRoleOpen(false)} submitLabel={createRoleMutation.isPending ? "Creating..." : "Create role"} pending={createRoleMutation.isPending || !roleName.trim()} />
          </form>
        </ModalShell>
      ) : null}

      {/* Rename role modal */}
      {renamingRole ? (
        <ModalShell title="Rename role" description="This changes the display name only — permissions stay the same." onClose={() => setRenamingRole(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (renameValue.trim()) renameMutation.mutate() }}>
            <Field label="Role name" required>
              <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} required autoFocus />
            </Field>
            <ModalFooter
              onCancel={() => setRenamingRole(null)}
              submitLabel={renameMutation.isPending ? "Saving..." : "Save"}
              pending={renameMutation.isPending || !renameValue.trim() || renameValue.trim() === renamingRole.name}
            />
          </form>
        </ModalShell>
      ) : null}

      {/* Role permissions modal */}
      {editingRoleId != null ? (
        <ModalShell
          title={`Permissions — ${roleDetail ? formatRoleLabel(roleDetail.name) : "..."}`}
          description="Choose what users with this role can do."
          onClose={() => setEditingRoleId(null)}
          wide
        >
          {editingRoleQuery.isLoading || permissionsQuery.isLoading ? <LoadingState label="Loading permissions..." /> : null}
          <div className="flex-1 space-y-5 overflow-y-auto">
            {permissionGroups.map(([group, perms]) => (
              <div key={group}>
                <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-slate-500">{formatRoleLabel(group)}</h4>
                <div className="grid gap-2 sm:grid-cols-2">
                  {perms.map((permission) => {
                    const checked = selectedPermissionIds.has(permission.id)
                    return (
                      <label
                        key={permission.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2 text-[13px] transition ${
                          checked ? "border-teal-300 bg-teal-50 text-teal-900" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 h-4 w-4 accent-teal-600"
                          checked={checked}
                          onChange={() => {
                            setSelectedPermissionIds((prev) => {
                              const next = new Set(prev)
                              if (next.has(permission.id)) next.delete(permission.id)
                              else next.add(permission.id)
                              return next
                            })
                          }}
                        />
                        <span>
                          <span className="block font-medium">{formatRoleLabel(permission.code.replace(/^[A-Z_]+_/, ""))}</span>
                          {permission.description ? <span className="block text-[11px] text-slate-500">{permission.description}</span> : null}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          <ModalFooter
            onCancel={() => setEditingRoleId(null)}
            submitLabel={permissionsMutation.isPending ? "Saving..." : "Save permissions"}
            pending={permissionsMutation.isPending || editingRoleQuery.isLoading}
            onSubmit={() => permissionsMutation.mutate()}
          />
        </ModalShell>
      ) : null}

      {/* User create/edit modal */}
      {userModal ? (
        <ModalShell
          title={userModal === "create" ? "Add user" : `Edit ${editingUser?.fullName ?? "user"}`}
          description={userModal === "create" ? "Create a login account and assign a role." : "Change the role, status, or reset the password."}
          onClose={() => setUserModal(null)}
        >
          <form className="space-y-3" onSubmit={submitUser}>
            {userModal === "create" ? (
              <>
                <Field label="Full name" required>
                  <Input value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} required />
                </Field>
                <Field label="Username" required>
                  <Input value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} required />
                </Field>
                <Field label="Password" required hint="At least 8 characters.">
                  <Input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required />
                </Field>
                <Field label="Confirm password" required>
                  <Input
                    type="password"
                    value={userForm.confirmPassword}
                    onChange={(e) => setUserForm({ ...userForm, confirmPassword: e.target.value })}
                    required
                  />
                  {userForm.confirmPassword && !passwordsMatch ? (
                    <span className="block text-[12px] text-red-600">Passwords do not match.</span>
                  ) : null}
                </Field>
              </>
            ) : (
              <>
                <Field label="Full name" required>
                  <Input value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} required />
                </Field>
                <Field label="Username">
                  <Input value={userForm.username} disabled />
                </Field>
                {isAdmin ? (
                  passwordEditOpen ? (
                    <>
                      <Field label="New password" required hint="At least 8 characters.">
                        <Input type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} required autoFocus />
                      </Field>
                      <Field label="Confirm new password" required>
                        <Input
                          type="password"
                          value={userForm.confirmPassword}
                          onChange={(e) => setUserForm({ ...userForm, confirmPassword: e.target.value })}
                          required
                        />
                        {!passwordsMatch ? (
                          <span className="block text-[12px] text-red-600">Passwords do not match.</span>
                        ) : null}
                      </Field>
                    </>
                  ) : (
                    <Field label="Password">
                      <div className="flex items-center gap-2">
                        <Input value="••••••••••••" disabled />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => { setUserForm({ ...userForm, password: "", confirmPassword: "" }); setPasswordEditOpen(true) }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </div>
                      <span className="block text-[12px] text-slate-500">Click the pencil to reset this user's password.</span>
                    </Field>
                  )
                ) : null}
              </>
            )}
            <Field label="Role" required>
              <select
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-900 focus:border-teal-400 focus:outline-none"
                value={userForm.roleId ?? ""}
                onChange={(e) => setUserForm({ ...userForm, roleId: e.target.value ? Number(e.target.value) : null })}
                required
              >
                <option value="">Select a role...</option>
                {(rolesQuery.data ?? [])
                  .filter((role) => role.name !== "Admin" || editingUser?.roleName === "Admin")
                  .map((role) => (
                    <option key={role.id} value={role.id}>{formatRoleLabel(role.name)}</option>
                  ))}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-[13px] text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-teal-600"
                checked={userForm.active}
                onChange={(e) => setUserForm({ ...userForm, active: e.target.checked })}
              />
              Account active (user can log in)
            </label>
            <ModalFooter
              onCancel={() => setUserModal(null)}
              submitLabel={userPending ? "Saving..." : userModal === "create" ? "Create user" : "Save changes"}
              pending={userPending || !userCanSubmit}
            />
          </form>
        </ModalShell>
      ) : null}
    </div>
  )
}

function ModalShell({
  title,
  description,
  onClose,
  children,
  wide,
}: {
  title: string
  description?: string
  onClose: () => void
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <Card className={`flex max-h-[85vh] w-full flex-col ${wide ? "max-w-2xl" : "max-w-md"}`}>
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description ? <p className="mt-0.5 text-[12px] text-slate-500">{description}</p> : null}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700">✕</button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </Card>
    </div>
  )
}

function ModalFooter({
  onCancel,
  submitLabel,
  pending,
  onSubmit,
}: {
  onCancel: () => void
  submitLabel: string
  pending: boolean
  onSubmit?: () => void
}) {
  return (
    <div className="flex items-center justify-end gap-2 pt-1">
      <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
      <Button size="sm" type={onSubmit ? "button" : "submit"} disabled={pending} onClick={onSubmit}>
        {submitLabel}
      </Button>
    </div>
  )
}
