import { faker } from '@faker-js/faker';
import { createStaff, deleteStaff } from 'src/api/farm.api';
import { expect, test } from 'src/fixtures/data.fixture';
import { STAFF_AGE } from 'src/helpers/testDataHelpers';

test.use({ storageState: undefined });

test.describe('Staff Assignment Management', () => {
  // Avoid overlapping field and assignment writes to the shared Rolnopol database.
  test.describe.configure({ mode: 'default' });

  let fieldName: string;
  let fullName: string;

  test.beforeEach(async ({ freshUser: _, createdStaff, createdField }) => {
    fieldName = createdField.name;
    fullName = `${createdStaff.name} ${createdStaff.surname}`;
  });

  test(
    'should assignment for new staff and field',
    {
      annotation: { type: 'case-id', description: 'TC-ASSIGN-001' },
      tag: ['@crud', '@farm', '@assignment'],
    },
    async ({ assignPage }) => {
      const expectedSuccessMessage = 'Staff assigned successfully!';

      await assignPage.goto();
      await assignPage.assignStaffToField(fieldName, fullName);

      const assignCard = assignPage.getAssignmentGridByField(fieldName);

      await expect(assignPage.notificationMessage).toHaveText(
        expectedSuccessMessage,
      );
      await expect(assignCard).toHaveCount(1);
      await expect(assignCard).toContainText(fullName);
    },
  );

  test(
    'should not show assigned staff in select dropdown',
    {
      annotation: { type: 'case-id', description: 'TC-ASSIGN-002' },
      tag: ['@crud', '@farm', '@assignment'],
    },
    async ({ assignPage }) => {
      await assignPage.goto();
      await assignPage.assignStaffToField(fieldName, fullName);

      // Verify the assigned worker cannot be selected again
      await assignPage.openAssignForm(fieldName);

      await expect(assignPage.staffSelectModal).not.toContainText(fullName);
    },
  );

  test(
    'should unassigned works correctly',
    {
      annotation: { type: 'case-id', description: 'TC-ASSIGN-003' },
      tag: ['@crud', '@farm', '@assignment'],
    },
    async ({ assignPage, page }) => {
      const expectedSuccessMessage = 'Staff unassigned successfully!';

      await assignPage.goto();
      await assignPage.assignStaffToField(fieldName, fullName);

      await expect(assignPage.unassignedStaffCount).toHaveText('0');

      // Unassign the worker from the field
      const assignmentGrid = assignPage.getAssignmentGridByField(fieldName);
      await assignmentGrid.getByTitle('Unassign').click();

      // Verify the worker is available for assignment again
      await expect(page.getByText(expectedSuccessMessage)).toBeVisible();
      await expect(assignPage.unassignedStaffCount).toHaveText('1');
    },
  );

  test.describe('Tree view with 2 farmer', () => {
    test(
      'should show 2 staff assigned to field in tree view',
      {
        annotation: { type: 'case-id', description: 'TC-ASSIGN-004' },
        tag: ['@crud', '@farm', '@assignment'],
      },
      async ({ assignPage, request }) => {
        const staffName2 = faker.person.firstName();
        const staffSurname2 = faker.person.lastName();
        const staffId2 = await createStaff(request, {
          name: staffName2,
          surname: staffSurname2,
          age: STAFF_AGE,
        });
        try {
          await assignPage.goto();
          await assignPage.assignStaffToField(fieldName, `${fullName}`);

          // Assign the second worker to the same field
          await assignPage.assignStaffToField(
            fieldName,
            `${staffName2} ${staffSurname2}`,
          );

          // Verify both workers appear under the field in tree view
          await assignPage.assignTree.click();
          await assignPage.assignmentsNodeTree.waitFor({ state: 'visible' });

          const fieldNode = assignPage.getTreeNodeByField(fieldName);

          await expect(fieldNode.locator('.tree-node-title')).toHaveText(
            fieldName,
          );
          await expect(
            fieldNode.locator('.tree-node-staff-count'),
          ).toContainText('2');
          await expect(fieldNode.locator('.tree-child-name').nth(0)).toHaveText(
            `${fullName}`,
          );
          await expect(fieldNode.locator('.tree-child-name').nth(1)).toHaveText(
            `${staffName2} ${staffSurname2}`,
          );
        } finally {
          await deleteStaff(request, staffId2);
        }
      },
    );
  });
});
