-- CreateTable
CREATE TABLE "OidcRole" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "OidcRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OidcRoleGroup" (
    "roleId" INTEGER NOT NULL,
    "groupId" INTEGER NOT NULL,

    CONSTRAINT "OidcRoleGroup_pkey" PRIMARY KEY ("roleId","groupId")
);

-- CreateTable
CREATE TABLE "OidcServiceRole" (
    "serviceId" INTEGER NOT NULL,
    "roleId" INTEGER NOT NULL,

    CONSTRAINT "OidcServiceRole_pkey" PRIMARY KEY ("serviceId","roleId")
);

-- CreateIndex
CREATE UNIQUE INDEX "OidcRole_name_key" ON "OidcRole"("name");

-- AddForeignKey
ALTER TABLE "OidcRoleGroup" ADD CONSTRAINT "OidcRoleGroup_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "OidcRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OidcRoleGroup" ADD CONSTRAINT "OidcRoleGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OidcServiceRole" ADD CONSTRAINT "OidcServiceRole_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "OidcService"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OidcServiceRole" ADD CONSTRAINT "OidcServiceRole_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "OidcRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;
